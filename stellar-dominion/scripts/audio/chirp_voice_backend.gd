class_name ChirpVoiceBackend
extends VoiceBackend
## Fallback ohne Sprachausgabe: spielt den gebackenen Roboter-Chirp (assets/audio/voice) über einen Player auf dem Voice-Bus.

var _manifest: AudioManifest
var _player: AudioStreamPlayer
var _streams: Dictionary = {}
var _on_end: Callable = Callable()


func _init(manifest: AudioManifest, player: AudioStreamPlayer) -> void:
	_manifest = manifest
	_player = player
	_player.finished.connect(_on_finished)


func is_ready() -> bool:
	return _player != null and _player.is_inside_tree()


func speak(key: String, text: String, _volume: float, on_end: Callable) -> float:
	var path := _manifest.voice_path(key, text)
	if path == "":
		return -1.0
	var stream := _stream(path)
	if stream == null:
		return -1.0
	_on_end = on_end
	_player.stream = stream
	# Die Lautstärke der Stimme regelt der Voice-Bus; `volume` gilt nur für TTS. Hier nur der Bake-Ausgleich.
	_player.volume_db = linear_to_db(_manifest.voice_gain(key, text))
	_player.play()
	return stream.get_length() + 0.5


func cancel() -> void:
	_on_end = Callable()
	_player.stop()


func _on_finished() -> void:
	if not _on_end.is_valid():
		return
	var done := _on_end
	_on_end = Callable()
	done.call()


func _stream(path: String) -> AudioStream:
	if not _streams.has(path):
		_streams[path] = load(path) as AudioStream if ResourceLoader.exists(path) else null
	return _streams[path] as AudioStream
