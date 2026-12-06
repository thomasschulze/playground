class_name AudioService
extends Node
## Einstieg der Audio-Schicht (Gegenstück zu createAudio() in index.js): Busse, Lautstärken, Ducking, Effekte, Musik, Ansager.
##
##   Musik ─┐
##   SFX   ─┼─► Master (Kompressor + Limiter) ─► Ausgabe        SFX-Plätze (je ein Bus mit Panner) ─► SFX
##   Stimme ┘
##
## Nutzung (Composition Root): `var audio := AudioService.new(); add_child(audio)`, danach `audio.music.play("menu")`,
## `audio.sfx.play(SfxNames.CLICK)`, `audio.voice.say(VoiceLines.SELECT)`, `audio.create_director(...)`. Nach `_ready()` ist alles einsatzbereit.
## Lautstärken und Ansage-Schalter setzt `apply_settings(Volumes, voice_enabled)`; die Standardwerte stehen in `Volumes`.

## Jede angenommene Ansage (Untertitel), auch bei ausgeschalteter Stimme oder ohne Sprachausgabe.
signal line_spoken(key: String, text: String, priority: int)

const BUS_MASTER := &"Master"
const BUS_MUSIC := &"Music"
const BUS_SFX := &"SFX"
const BUS_VOICE := &"Voice"
## Faktor der Musiklautstärke, während der Ansager spricht.
const DUCK_LEVEL := 0.45
const DUCK_RAMP_SEC := 0.15

var manifest: AudioManifest
var sfx: SfxPlayer
var music: MusicPlayer
var voice: VoiceAnnouncer

var _volumes := Volumes.defaults()
var _muted := false
var _duck_target := 1.0
var _duck_current := 1.0
var _chirp_player: AudioStreamPlayer


func _ready() -> void:
	setup()


## Baut Busse, Player und Ansager auf (idempotent). `_ready()` ruft das auf; Tests ohne laufenden Szenenbaum rufen es selbst.
func setup() -> void:
	if manifest != null:
		return
	manifest = AudioManifest.load_default()
	setup_buses()
	sfx = SfxPlayer.new()
	sfx.name = "Sfx"
	add_child(sfx)
	sfx.setup(manifest, BUS_SFX)
	music = MusicPlayer.new()
	music.name = "Music"
	add_child(music)
	music.setup(manifest, BUS_MUSIC)
	_chirp_player = AudioStreamPlayer.new()
	_chirp_player.name = "Chirp"
	_chirp_player.bus = BUS_VOICE
	add_child(_chirp_player)
	var backends: Array[VoiceBackend] = [TtsVoiceBackend.new(), ChirpVoiceBackend.new(manifest, _chirp_player)]
	voice = VoiceAnnouncer.new(backends, now, _voice_tts_volume, _on_speak_start, _on_speak_end)
	voice.line_spoken.connect(_on_line)
	_apply_volumes()


func _process(delta: float) -> void:
	if voice != null:
		voice.update()
	if not is_equal_approx(_duck_current, _duck_target):
		_duck_current = move_toward(_duck_current, _duck_target, delta * (1.0 - DUCK_LEVEL) / DUCK_RAMP_SEC)
		_apply_volumes()


## Legt die Busse an (idempotent) und bestückt Master mit Kompressor und Limiter.
static func setup_buses() -> void:
	for bus_name: StringName in [BUS_MUSIC, BUS_SFX, BUS_VOICE]:
		if AudioServer.get_bus_index(bus_name) < 0:
			var idx := AudioServer.bus_count
			AudioServer.add_bus(idx)
			AudioServer.set_bus_name(idx, bus_name)
			AudioServer.set_bus_send(idx, BUS_MASTER)
	var master := AudioServer.get_bus_index(BUS_MASTER)
	if AudioServer.get_bus_effect_count(master) == 0:
		# „Glue“-Kompressor und Limiter wie in engine.js (-16 dB / 3,5:1, Limiter knapp unter Vollausschlag).
		var glue := AudioEffectCompressor.new()
		glue.threshold = -16.0
		glue.ratio = 3.5
		glue.attack_us = 4000.0
		glue.release_ms = 250.0
		AudioServer.add_bus_effect(master, glue)
		var limiter := AudioEffectHardLimiter.new()
		limiter.ceiling_db = -1.0
		limiter.release = 0.1
		AudioServer.add_bus_effect(master, limiter)


## Übernimmt die Lautstärken (Kopie; spätere Änderungen an `volumes` wirken nicht).
func set_volumes(volumes: Volumes) -> void:
	_volumes = volumes.copy()
	_apply_volumes()


## Übernimmt Lautstärken und Ansage-Schalter der Einstellungen in einem Schritt.
func apply_settings(volumes: Volumes, voice_enabled: bool) -> void:
	set_volumes(volumes)
	voice.set_enabled(voice_enabled)


## Die aktuellen Lautstärken (Kopie).
func get_volumes() -> Volumes:
	return _volumes.copy()


func set_muted(muted: bool) -> void:
	_muted = muted
	_apply_volumes()


func is_muted() -> bool:
	return _muted


## Effektive lineare Lautstärke eines Kanals; Musik/SFX/Stimme inklusive Master (für TTS), Master allein. Stumm = 0.
func effective_volume(channel: Volumes.Channel) -> float:
	if _muted:
		return 0.0
	if channel == Volumes.Channel.MASTER:
		return _volumes.master
	return _volumes.master * _volumes.of(channel)


## Musik leiser, solange der Ansager spricht.
func set_ducked(ducked: bool) -> void:
	_duck_target = DUCK_LEVEL if ducked else 1.0


## Ereignis-Mapper für ein Spiel. `get_view_tiles() -> Rect2` liefert den Kameraausschnitt in Tile-Einheiten,
## `player` ist der hörende Spieler. Pro Frame `director.update()` und pro Sim-Schritt `director.handle_events(...)`.
func create_director(player: int, get_view_tiles: Callable, adaptive_music: bool = true) -> SoundDirector:
	var sink := ServiceDirectorSink.new(sfx, voice, music, now, get_view_tiles)
	return SoundDirector.new(player, sink, adaptive_music)


## Uhr des Audiodienstes in Sekunden (Cooldowns, Feuerdrosselung, Kampfhaltezeit).
func now() -> float:
	return Time.get_ticks_msec() / 1000.0


# ---------------------------------------------------------------- Oberflächen-Helfer

func ui_click() -> void:
	sfx.play(SfxNames.CLICK)


func ui_hover() -> void:
	sfx.play(SfxNames.MENU_HOVER)


func ui_confirm() -> void:
	sfx.play(SfxNames.MENU_CONFIRM)


func ui_error() -> void:
	sfx.play(SfxNames.ERROR)


func ui_typing() -> void:
	sfx.play(SfxNames.TYPING)


## Auswahl-Rückmeldung: Blip plus gelegentlich „Zu Befehl“.
func ui_select() -> void:
	sfx.play(SfxNames.SELECT)
	voice.say(VoiceLines.SELECT)


func ui_ack_move() -> void:
	sfx.play(SfxNames.ACK_MOVE)
	voice.say(VoiceLines.ACK)


func ui_ack_attack() -> void:
	sfx.play(SfxNames.ACK_ATTACK)
	voice.say(VoiceLines.ACK)


# ---------------------------------------------------------------- intern

func _voice_tts_volume() -> float:
	return effective_volume(Volumes.Channel.VOICE)


func _on_speak_start() -> void:
	set_ducked(true)


func _on_speak_end() -> void:
	set_ducked(false)


func _on_line(key: String, text: String, priority: int) -> void:
	line_spoken.emit(key, text, priority)


func _apply_volumes() -> void:
	var master := AudioServer.get_bus_index(BUS_MASTER)
	AudioServer.set_bus_mute(master, _muted)
	AudioServer.set_bus_volume_db(master, _db(_volumes.master))
	AudioServer.set_bus_volume_db(AudioServer.get_bus_index(BUS_MUSIC), _db(_volumes.music * _duck_current))
	AudioServer.set_bus_volume_db(AudioServer.get_bus_index(BUS_SFX), _db(_volumes.sfx))
	AudioServer.set_bus_volume_db(AudioServer.get_bus_index(BUS_VOICE), _db(_volumes.voice))


static func _db(linear: float) -> float:
	return linear_to_db(linear) if linear > 0.0001 else -80.0
