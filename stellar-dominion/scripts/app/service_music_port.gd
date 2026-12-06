class_name ServiceMusicPort
extends MusicPort
## Adapter der Musikwahl auf den `MusicPlayer` des `AudioService`.

var _audio: AudioService


func _init(audio_service: AudioService) -> void:
	_audio = audio_service


func play(track: String, fade: float = 1.5) -> void:
	_audio.music.play(track, fade)


func stop(fade: float = 1.0) -> void:
	_audio.music.stop(fade)
