class_name ServiceMissionAudio
extends MissionAudioPort
## Adapter des Einsatzklangs auf den `AudioService`: hält während einer Mission den Klang-Director, sagt Zeilen an und reicht
## Ansagen-Untertitel als Signal `line_spoken` an die Oberfläche.

var _audio: AudioService
var _director: SoundDirector = null


func _init(audio_service: AudioService) -> void:
	_audio = audio_service
	_audio.line_spoken.connect(_on_line_spoken)


func begin_mission(player: int, get_view_tiles: Callable) -> void:
	_director = _audio.create_director(player, get_view_tiles)


func on_event(event: Dictionary) -> void:
	if _director != null:
		_director.handle_event(event)


func update() -> void:
	if _director != null:
		_director.update()


func end_mission() -> void:
	_director = null


func announce(line: String) -> void:
	_audio.voice.say(line)


func play_effect(sfx_name: String, volume: float = 1.0) -> void:
	_audio.sfx.play(sfx_name, volume)


func _on_line_spoken(_key: String, text: String, priority: int) -> void:
	line_spoken.emit(text, priority)
