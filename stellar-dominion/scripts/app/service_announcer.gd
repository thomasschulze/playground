class_name ServiceAnnouncer
extends Announcer
## Adapter der Ansagen und Einzelklänge auf den `AudioService` (Ansager und Effekt-Player).

var _audio: AudioService


func _init(audio_service: AudioService) -> void:
	_audio = audio_service


func announce(line: String) -> void:
	_audio.voice.say(line)


func play_effect(sfx_name: String, volume: float = 1.0) -> void:
	_audio.sfx.play(sfx_name, volume)
