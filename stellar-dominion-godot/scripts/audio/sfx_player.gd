class_name SfxPlayer
extends Node
## Effekt-Player (Port von sfx.js): Pool aus AudioStreamPlayern, Varianten, Tonhöhen-Streuung, Stereo-Pan,
## Stimmenbegrenzung je Effekt und Mindestabstand zwischen zwei Starts.
## Pan: jeder Pool-Platz hat einen eigenen Bus mit AudioEffectPanner, der auf den SFX-Bus geht.

const SLOT_COUNT := 24
const SLOT_BUS_PREFIX := "SfxSlot"

var _manifest: AudioManifest
var _target_bus: StringName = &"SFX"
var _slots: Array[AudioStreamPlayer] = []
var _panners: Array[AudioEffectPanner] = []
var _slot_name: Array[String] = []
var _slot_started: PackedFloat64Array = PackedFloat64Array()
var _last_start: Dictionary = {}
var _streams: Dictionary = {}
var _rng := RandomNumberGenerator.new()
var _clock: Callable = Callable()
var _unknown_warned: Dictionary = {}


## Erzeugt einen einsatzbereiten Player mit seinen Stimmen-Plätzen. `target_bus` muss existieren; `clock` liefert Sekunden
## (Standard: Engine-Zeit), austauschbar für Tests.
static func create(manifest: AudioManifest, target_bus: StringName = &"SFX", clock: Callable = Callable()) -> SfxPlayer:
	var player := SfxPlayer.new()
	player._configure(manifest, target_bus, clock)
	return player


func _configure(manifest: AudioManifest, target_bus: StringName, clock: Callable) -> void:
	_manifest = manifest
	_target_bus = target_bus
	_clock = clock
	_rng.randomize()
	for i in SLOT_COUNT:
		var bus_name := StringName("%s%d" % [SLOT_BUS_PREFIX, i])
		var bus_index := AudioServer.get_bus_index(bus_name)
		var panner: AudioEffectPanner
		if bus_index < 0:
			bus_index = AudioServer.bus_count
			AudioServer.add_bus(bus_index)
			AudioServer.set_bus_name(bus_index, bus_name)
			panner = AudioEffectPanner.new()
			AudioServer.add_bus_effect(bus_index, panner)
		else:
			panner = AudioServer.get_bus_effect(bus_index, 0) as AudioEffectPanner
		AudioServer.set_bus_send(bus_index, target_bus)
		var player := AudioStreamPlayer.new()
		player.bus = bus_name
		add_child(player)
		_slots.append(player)
		_panners.append(panner)
		_slot_name.append("")
		_slot_started.append(0.0)


func _exit_tree() -> void:
	# Pool-Busse wieder entfernen (hinten beginnen, damit die Indizes stabil bleiben).
	for i in range(SLOT_COUNT - 1, -1, -1):
		var idx := AudioServer.get_bus_index(StringName("%s%d" % [SLOT_BUS_PREFIX, i]))
		if idx >= 0:
			AudioServer.remove_bus(idx)


## Spielt einen Effekt (`SfxNames.*`). `volume` 0..1 (linear), `pan` -1..1, `rate` Tonhöhenfaktor. Gibt zurück, ob etwas gestartet
## wurde (false auch bei Mindestabstand, zu leise oder fehlendem Baum). Ein Name, den das Manifest nicht kennt, ist ein
## Programmierfehler und meldet einmal je Name eine Warnung.
func play(sfx_name: String, volume: float = 1.0, pan: float = 0.0, rate: float = 1.0) -> bool:
	if _manifest == null:
		push_error("SfxPlayer.play: Player ohne Manifest (mit SfxPlayer.create erzeugen)")
		return false
	var entry: Dictionary = _manifest.sfx_entry(sfx_name)
	if entry.is_empty():
		if not _unknown_warned.has(sfx_name):
			_unknown_warned[sfx_name] = true
			push_warning("SfxPlayer: unbekannter Effekt '%s'" % sfx_name)
		return false
	if volume <= 0.001 or _slots.is_empty() or not is_inside_tree():
		return false
	var files: Array = entry["files"]
	if files.is_empty():
		return false
	var now := _now()
	if now - float(_last_start.get(sfx_name, -INF)) < float(entry["min_interval"]):
		return false

	# Gleichzeitige Instanzen desselben Effekts begrenzen: die älteste wird verdrängt.
	var same: Array[int] = []
	for i in _slots.size():
		if _slot_name[i] == sfx_name and _slots[i].playing:
			same.append(i)
	if same.size() >= int(entry["max_voices"]):
		_stop_slot(_oldest(same))

	var slot := _free_slot()
	if slot < 0:
		if volume < 0.5:
			return false
		var busy: Array[int] = []
		for i in _slots.size():
			busy.append(i)
		slot = _oldest(busy)
		_stop_slot(slot)

	var file: Dictionary = files[_rng.randi() % files.size()]
	var stream := _stream(AudioManifest.ROOT + String(file["path"]))
	if stream == null:
		return false
	# Der Bake senkt übersteuernde Quellen ab (`scale` < 1); die Verstärkung gleicht das aus.
	var gain := float(entry["gain"]) / maxf(float(file.get("scale", 1.0)), 0.01)
	var variation := float(entry["variation"])
	var player := _slots[slot]
	player.stream = stream
	player.volume_db = linear_to_db(maxf(gain * volume, 0.0001))
	player.pitch_scale = maxf(0.1, rate * (1.0 + (_rng.randf() * 2.0 - 1.0) * variation))
	_panners[slot].pan = clampf(pan, -1.0, 1.0)
	player.play()
	_slot_name[slot] = sfx_name
	_slot_started[slot] = now
	_last_start[sfx_name] = now
	return true


## Namen, die angefragt wurden, dem Manifest aber fehlen (je einmal; für Tests und Diagnose).
func unknown_names() -> Array[String]:
	var out: Array[String] = []
	out.assign(_unknown_warned.keys())
	return out


## Anzahl gerade klingender Effekte (für Tests und Diagnose).
func active_count() -> int:
	var n := 0
	for p in _slots:
		if p.playing:
			n += 1
	return n


func stop_all() -> void:
	for i in _slots.size():
		_stop_slot(i)


func _free_slot() -> int:
	for i in _slots.size():
		if not _slots[i].playing:
			return i
	return -1


func _oldest(indices: Array[int]) -> int:
	var best: int = indices[0]
	for i in indices:
		if _slot_started[i] < _slot_started[best]:
			best = i
	return best


func _stop_slot(i: int) -> void:
	_slots[i].stop()
	_slot_name[i] = ""


func _stream(path: String) -> AudioStream:
	if _streams.has(path):
		return _streams[path] as AudioStream
	var stream: AudioStream = null
	if ResourceLoader.exists(path):
		stream = load(path) as AudioStream
	_streams[path] = stream
	return stream


func _now() -> float:
	if _clock.is_valid():
		return float(_clock.call())
	return Time.get_ticks_msec() / 1000.0
