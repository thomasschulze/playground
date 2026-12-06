class_name Volumes
extends RefCounted
## Lautstärken der vier Kanäle (linear 0..1). Typisierter Ersatz für das frühere `{ "master": …, … }`-Dictionary.
## Die Standardwerte des Audiodienstes stehen hier. `SettingsPort.SCHEMA` (ui darf audio nicht kennen) führt dieselben Zahlen als Literale;
## `test_audio` prüft, dass beide übereinstimmen.

enum Channel { MASTER, MUSIC, SFX, VOICE }

const DEFAULT_MASTER := 0.8
const DEFAULT_MUSIC := 0.6
const DEFAULT_SFX := 0.8
const DEFAULT_VOICE := 0.9

var master: float = DEFAULT_MASTER:
	set(value):
		master = clampf(value, 0.0, 1.0)
var music: float = DEFAULT_MUSIC:
	set(value):
		music = clampf(value, 0.0, 1.0)
var sfx: float = DEFAULT_SFX:
	set(value):
		sfx = clampf(value, 0.0, 1.0)
var voice: float = DEFAULT_VOICE:
	set(value):
		voice = clampf(value, 0.0, 1.0)


func _init(master_volume: float = DEFAULT_MASTER, music_volume: float = DEFAULT_MUSIC, sfx_volume: float = DEFAULT_SFX,
		voice_volume: float = DEFAULT_VOICE) -> void:
	master = master_volume
	music = music_volume
	sfx = sfx_volume
	voice = voice_volume


## Die Standardlautstärken.
static func defaults() -> Volumes:
	return Volumes.new()


## Lautstärke eines Kanals (ohne Master-Faktor).
func of(channel: Channel) -> float:
	match channel:
		Channel.MASTER:
			return master
		Channel.MUSIC:
			return music
		Channel.SFX:
			return sfx
		_:
			return voice


## Unabhängige Kopie.
func copy() -> Volumes:
	return Volumes.new(master, music, sfx, voice)


func is_equal_to(other: Volumes) -> bool:
	return is_equal_approx(master, other.master) and is_equal_approx(music, other.music) \
		and is_equal_approx(sfx, other.sfx) and is_equal_approx(voice, other.voice)
