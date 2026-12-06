class_name ServiceVoiceHost
extends VoiceHost
## Verbindet den `VoiceAnnouncer` mit dem `AudioService`: dessen Uhr, die effektive Stimmenlautstärke und das Absenken der Musik
## (Ducking) während einer Ansage.

var _service: AudioService


func _init(service: AudioService) -> void:
	_service = service


func now() -> float:
	return _service.now()


func volume() -> float:
	return _service.effective_volume(Volumes.Channel.VOICE)


func on_speak_started() -> void:
	_service.set_ducked(true)


func on_speak_ended() -> void:
	_service.set_ducked(false)
