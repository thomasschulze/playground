class_name ServiceUiSounds
extends UiSounds
## Adapter der Bedienklänge auf den echten `AudioService` (Effekt-Player und Ansager).

var _audio: AudioService


func _init(audio_service: AudioService) -> void:
	_audio = audio_service


func hover() -> void:
	_audio.sfx.play(SfxNames.MENU_HOVER)


func click() -> void:
	_audio.sfx.play(SfxNames.CLICK)


func confirm() -> void:
	_audio.sfx.play(SfxNames.MENU_CONFIRM)


func error() -> void:
	_audio.sfx.play(SfxNames.ERROR)


func typing() -> void:
	_audio.sfx.play(SfxNames.TYPING)


## Blip plus gelegentlich „Zu Befehl“.
func select() -> void:
	_audio.sfx.play(SfxNames.SELECT)
	_audio.voice.say(VoiceLines.SELECT)


func ack_move() -> void:
	_audio.sfx.play(SfxNames.ACK_MOVE)
	_audio.voice.say(VoiceLines.ACK)


func ack_attack() -> void:
	_audio.sfx.play(SfxNames.ACK_ATTACK)
	_audio.voice.say(VoiceLines.ACK)
