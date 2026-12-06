class_name DirectorSink
extends RefCounted
## Schnittstelle, über die der `SoundDirector` nach außen wirkt und liest: Effekte spielen, ansagen, Musik steuern sowie Uhr und
## Kameraausschnitt (Hörerposition). Die Basisklasse tut nichts (Null-Objekt); `ServiceDirectorSink` verbindet sie mit dem
## `AudioService`, Tests geben einen aufzeichnenden Unterklassen-Rekorder.


## Uhr in Sekunden (monoton).
func now() -> float:
	return 0.0


## Sichtbarer Kameraausschnitt in Tile-Einheiten (der „Hörer“).
func view_tiles() -> Rect2:
	return Rect2()


## Spielt einen Effekt (`volume` 0..1, `pan` -1..1). Gibt zurück, ob etwas gestartet wurde.
func play_sfx_at(_sfx_name: String, _volume: float, _pan: float) -> bool:
	return false


## Sagt eine Zeile an (`VoiceLines.*`). Gibt zurück, ob sie gesprochen oder eingereiht wurde.
func say(_key: String) -> bool:
	return false


func music_play(_key: String, _fade: float) -> void:
	pass


func music_set_intensity(_level: float) -> void:
	pass
