class_name MusicPlayer
extends Node
## Musik-Player (Port von music.js): spielt die gebackenen Stems eines Tracks sample-synchron (AudioStreamSynchronized),
## schaltet Stems nach Intensität weich zu/ab und überblendet zwischen Tracks. Schleifen sind nahtlos
## (der Bake legt die Nachklänge des Schleifenendes an den Anfang). Einmalige Stinger (Sieg/Niederlage) laufen ohne Schleife.
##
## Stem-Regeln stehen in music.json: `gate: {min: 0.6}` = nur ab dieser Intensität, `gate: {max: 0.6}` = nur darunter.

signal track_finished(key: String)

const BUS := AudioService.BUS_MUSIC
const SILENT_DB := -80.0
const STINGER_FADE_IN := 0.05
## Platzhalter für `start_intensity`: der Track startet mit seiner eigenen Vorgabe (`default_intensity` in music.json).
const TRACK_DEFAULT_INTENSITY := -1.0

## Ein laufender (oder ausblendender) Track.
class PlayingTrack:
	extends RefCounted
	var key := ""
	var player: AudioStreamPlayer
	var sync: AudioStreamSynchronized
	var gates: Array[Dictionary] = []
	var stem_gain: PackedFloat32Array = PackedFloat32Array()
	var stem_db: PackedFloat32Array = PackedFloat32Array()
	var stem_fade := 1.5
	var gain := 0.0
	var target := 1.0
	var fade_rate := 1.0
	var looping := true

var _manifest: AudioManifest
var _current: PlayingTrack = null
var _fading: Array[PlayingTrack] = []
var _intensity := 1.0
var _streams: Dictionary = {}
var _bus: StringName = BUS
var _unknown := WarnOnce.new()


## Erzeugt einen einsatzbereiten Player (Abhängigkeiten sofort, kein Zwischenzustand ohne Manifest).
static func create(manifest: AudioManifest, bus: StringName = BUS) -> MusicPlayer:
	var player := MusicPlayer.new()
	player._manifest = manifest
	player._bus = bus
	player.set_process(false)
	return player


## Schlüssel des laufenden Tracks, sonst "".
var current_key: String:
	get:
		return _current.key if _current != null else ""

## Aktuelle Intensität 0..1.
var intensity: float:
	get:
		return _intensity


## Wechselt per Überblendung zum Track. Derselbe Track läuft einfach weiter. `fade`: Sekunden der Überblendung.
## `start_intensity`: 0..1, jeder negative Wert (`TRACK_DEFAULT_INTENSITY`) = Vorgabe des Tracks; sie gilt nur bei einem Trackwechsel.
## Gibt false zurück, wenn der Track oder seine Dateien fehlen. Ein Schlüssel, den das Manifest nicht kennt, ist ein
## Programmierfehler und meldet einmal je Schlüssel eine Warnung. Ein Player ohne Manifest (nicht über `create` gebaut) meldet `push_error`.
func play(key: String, fade: float = 1.5, start_intensity: float = TRACK_DEFAULT_INTENSITY) -> bool:
	if _manifest == null:
		push_error("MusicPlayer.play: Player ohne Manifest (mit MusicPlayer.create erzeugen)")
		return false
	var meta: Dictionary = _manifest.track_meta(key)
	if meta.is_empty():
		_unknown.warn(key, "MusicPlayer: unbekannter Track '%s'" % key)
		return false
	if _current != null and _current.key == key:
		return true
	var track := _build(key, meta, fade)
	if track == null:
		return false
	_retire_current(fade)
	_intensity = clampf(start_intensity, 0.0, 1.0) if start_intensity >= 0.0 else float(meta.get("default_intensity", 1.0))
	_apply_gates(track, -1.0)
	_current = track
	if track.player.is_inside_tree():
		track.player.play()
	set_process(true)
	return true


## Schlüssel, die angefragt wurden, dem Manifest aber fehlen (je einmal; für Tests und Diagnose).
func unknown_keys() -> Array[String]:
	return _unknown.keys()


## Blendet den laufenden Track aus.
func stop(fade: float = 1.0) -> void:
	_retire_current(fade)


## 0..1: Stems mit `gate.min` kommen ab dieser Stufe dazu, Stems mit `gate.max` gehen.
func set_intensity(level: float) -> void:
	_intensity = clampf(level, 0.0, 1.0)


## Aktuelle Stem-Lautstärken des laufenden Tracks (Name → 0..1), für Diagnose und Tests.
func stem_levels() -> Dictionary:
	var out := {}
	if _current == null:
		return out
	var stems: Array = _manifest.track_meta(_current.key)["stems"]
	for i in stems.size():
		out[String((stems[i] as Dictionary)["name"])] = _current.stem_gain[i]
	return out


func _process(delta: float) -> void:
	if _current != null:
		_step_track(_current, delta, true)
		if not _current.looping and not _current.player.playing and _current.gain > 0.0:
			var key := _current.key
			_dispose(_current)
			_current = null
			track_finished.emit(key)
	var i := _fading.size() - 1
	while i >= 0:
		var t := _fading[i]
		_step_track(t, delta, false)
		if t.gain <= 0.001 or not t.player.playing:
			_dispose(t)
			_fading.remove_at(i)
		i -= 1
	if _current == null and _fading.is_empty():
		set_process(false)


func _step_track(t: PlayingTrack, delta: float, gated: bool) -> void:
	t.gain = move_toward(t.gain, t.target, delta * t.fade_rate)
	t.player.volume_db = linear_to_db(maxf(t.gain, 0.0001)) if t.gain > 0.0 else SILENT_DB
	if gated:
		_apply_gates(t, delta)


## `delta` < 0: sofort setzen (Trackstart), sonst weich um delta weiterblenden.
func _apply_gates(t: PlayingTrack, delta: float) -> void:
	for i in t.gates.size():
		var want := 1.0 if _gate_open(t.gates[i]) else 0.0
		var cur := t.stem_gain[i]
		var nxt := want if delta < 0.0 else move_toward(cur, want, delta / maxf(t.stem_fade, 0.05))
		t.stem_gain[i] = nxt
		var db := linear_to_db(nxt) if nxt > 0.001 else SILENT_DB
		if not is_equal_approx(db, t.stem_db[i]):
			t.stem_db[i] = db
			t.sync.set_sync_stream_volume(i, db)


func _gate_open(gate: Dictionary) -> bool:
	if gate.has("min") and _intensity < float(gate["min"]):
		return false
	if gate.has("max") and _intensity >= float(gate["max"]):
		return false
	return true


func _build(key: String, meta: Dictionary, fade: float) -> PlayingTrack:
	var stems: Array = meta["stems"]
	var looping: bool = bool(meta.get("loop", true))
	var t := PlayingTrack.new()
	t.key = key
	t.looping = looping
	t.sync = AudioStreamSynchronized.new()
	t.sync.stream_count = stems.size()
	t.stem_fade = float(meta.get("fade_seconds", 1.5))
	for i in stems.size():
		var stem: Dictionary = stems[i]
		var stream := _stream(AudioManifest.ROOT + String(stem["file"]), looping)
		if stream == null:
			return null
		t.sync.set_sync_stream(i, stream)
		t.sync.set_sync_stream_volume(i, SILENT_DB)
		t.gates.append(stem.get("gate", {}))
		t.stem_gain.append(0.0)
		t.stem_db.append(SILENT_DB)
	t.fade_rate = 1.0 / maxf(fade if looping else STINGER_FADE_IN, 0.01)
	t.gain = 0.0
	t.target = 1.0
	t.player = AudioStreamPlayer.new()
	t.player.bus = _bus
	t.player.stream = t.sync
	t.player.volume_db = SILENT_DB
	add_child(t.player)
	return t


func _stream(path: String, looping: bool) -> AudioStream:
	if not _streams.has(path):
		var stream: AudioStream = null
		if ResourceLoader.exists(path):
			stream = load(path) as AudioStream
		_streams[path] = stream
	var s: AudioStream = _streams[path] as AudioStream
	if s is AudioStreamOggVorbis:
		(s as AudioStreamOggVorbis).loop = looping
	return s


func _retire_current(fade: float) -> void:
	if _current == null:
		return
	_current.target = 0.0
	_current.fade_rate = 1.0 / maxf(fade, 0.01)
	_fading.append(_current)
	_current = null


func _dispose(t: PlayingTrack) -> void:
	t.player.stop()
	t.player.queue_free()
