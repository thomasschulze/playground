class_name AudioServicePort
extends UiAudioPort
## Adapter der UI-Klangschnittstelle auf den echten `AudioService` (Audio-Schicht). Hält während einer Mission den
## Klang-Director und reicht Ansagen-Untertitel als Signal `subtitle` an die Oberfläche.

var _audio: AudioService
var _director: SoundDirector = null


func _init(audio_service: AudioService) -> void:
	_audio = audio_service
	_audio.line_spoken.connect(_on_line_spoken)


func ui_select() -> void:
	_audio.ui_select()


func ui_click() -> void:
	_audio.ui_click()


func ui_hover() -> void:
	_audio.ui_hover()


func ui_confirm() -> void:
	_audio.ui_confirm()


func ui_error() -> void:
	_audio.ui_error()


func ui_ack_move() -> void:
	_audio.ui_ack_move()


func ui_ack_attack() -> void:
	_audio.ui_ack_attack()


func ui_typing() -> void:
	_audio.ui_typing()


func say_voice(key: String) -> void:
	_audio.voice.say(key)


func play_music(key: String, fade: float = 1.5) -> void:
	_audio.music.play(key, fade)


func stop_music(fade: float = 1.0) -> void:
	_audio.music.stop(fade)


func play_sfx(sfx_name: String, volume: float = 1.0) -> void:
	_audio.sfx.play(sfx_name, volume)


func begin_mission_audio(player: int, get_view_tiles: Callable) -> void:
	_director = _audio.create_director(player, get_view_tiles)


func mission_event(event: Dictionary) -> void:
	if _director != null:
		_director.handle_event(event)


func update_mission_audio() -> void:
	if _director != null:
		_director.update()


func end_mission_audio() -> void:
	_director = null


func _on_line_spoken(_key: String, text: String, priority: int) -> void:
	subtitle.emit(text, priority)
