class_name ServiceDirectorSink
extends DirectorSink
## Verbindet den `SoundDirector` mit den Bausteinen des `AudioService` (Effekt-Player, Ansager, Musik-Player, Uhr) und einem
## Kamera-Callable `() -> Rect2` (Ausschnitt in Tiles).

var _sfx: SfxPlayer
var _announcer: VoiceAnnouncer
var _music: MusicPlayer
var _clock: Callable
var _get_view_tiles: Callable


func _init(sfx_player: SfxPlayer, announcer: VoiceAnnouncer, music_player: MusicPlayer, clock: Callable, get_view_tiles: Callable) -> void:
	_sfx = sfx_player
	_announcer = announcer
	_music = music_player
	_clock = clock
	_get_view_tiles = get_view_tiles


func now() -> float:
	return float(_clock.call())


func view_tiles() -> Rect2:
	return _get_view_tiles.call()


func play_sfx_at(sfx_name: String, volume: float, pan: float) -> bool:
	return _sfx.play(sfx_name, volume, pan)


func say(key: String) -> bool:
	return VoiceAnnouncer.is_spoken_or_queued(_announcer.say(key))


func play_music(key: String, fade: float) -> void:
	_music.play(key, fade)


func set_music_intensity(level: float) -> void:
	_music.set_intensity(level)
