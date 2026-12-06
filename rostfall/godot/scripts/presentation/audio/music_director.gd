class_name MusicDirector
extends Node
## Generative Musik je Gebiet (AudioEngine.startMusic in JS) aus gebackenen Bausteinen: dunkle Pads alle 5,5–7,5 s, sparsame Arpeggios
## alle 1,4–3,6 s (Wahrscheinlichkeit 0,55) und eine Dauer-Ambience (Regen oder Maschinenbrummen). Alles läuft über den Music-Bus.

const DIR := "res://assets/generated/audio/music/"
const MANIFEST := "res://assets/generated/audio/audio_manifest.json"
const PAD_INTERVAL := Vector2(5.5, 7.5)
const ARP_INTERVAL := Vector2(1.4, 3.6)
const ARP_CHANCE := 0.55
const PAD_VOICES := 3
const ARP_VOICES := 4

var _manifest: Dictionary = {}
var _biome := ""
var _pad_in := 0.0
var _arp_in := 0.0
var _pads: Array[AudioStreamPlayer] = []
var _arps: Array[AudioStreamPlayer] = []
var _ambience := AudioStreamPlayer.new()
var _rng := RandomNumberGenerator.new()
var _streams := {}


func _init() -> void:
	_rng.randomize()
	var f := FileAccess.open(MANIFEST, FileAccess.READ)
	if f != null:
		var parsed: Variant = JSON.parse_string(f.get_as_text())
		if parsed is Dictionary:
			_manifest = parsed
	for i in PAD_VOICES:
		_pads.append(_voice())
	for i in ARP_VOICES:
		_arps.append(_voice())
	_ambience.bus = AudioBuses.MUSIC
	_ambience.finished.connect(_on_ambience_finished)
	add_child(_ambience)
	set_process(false)


func _voice() -> AudioStreamPlayer:
	var p := AudioStreamPlayer.new()
	p.bus = AudioBuses.MUSIC
	add_child(p)
	return p


func biome() -> String:
	return _biome


## Startet die Musik des Gebiets; läuft sie schon, passiert nichts.
func start(biome_id: String) -> void:
	if biome_id == _biome or _manifest.is_empty():
		return
	stop()
	var data: Variant = _manifest.get("biomes", {}).get(biome_id)
	if data == null:
		return
	_biome = biome_id
	_pad_in = 0.0
	_arp_in = 0.0
	var amb: Variant = _stream(String(data["ambience"]))
	if amb != null:
		_ambience.stream = amb
		_ambience.play()
	set_process(true)


func stop() -> void:
	_biome = ""
	set_process(false)
	_ambience.stop()
	for p in _pads + _arps:
		p.stop()


func _process(dt: float) -> void:
	_pad_in -= dt
	_arp_in -= dt
	var data: Dictionary = _manifest["biomes"][_biome]
	if _pad_in <= 0.0:
		_pad_in = _rng.randf_range(PAD_INTERVAL.x, PAD_INTERVAL.y)
		_play_random(_pads, data["pads"])
	if _arp_in <= 0.0:
		_arp_in = _rng.randf_range(ARP_INTERVAL.x, ARP_INTERVAL.y)
		if _rng.randf() < ARP_CHANCE:
			_play_random(_arps, data["arps"])


func _play_random(voices: Array[AudioStreamPlayer], names: Array) -> void:
	var stream := _stream(String(names[_rng.randi() % names.size()]))
	if stream == null:
		return
	for p in voices:
		if not p.playing:
			p.stream = stream
			p.play()
			return


## Die Ambience ist ein Loop: bricht der Wiedergabe-Loop (je nach Importformat) ab, starten wir sie neu.
func _on_ambience_finished() -> void:
	if _biome != "":
		_ambience.play()


func _stream(stream_name: String) -> AudioStream:
	if not _streams.has(stream_name):
		var path := DIR + stream_name + ".wav"
		_streams[stream_name] = load(path) if ResourceLoader.exists(path) else null
	return _streams[stream_name]
