class_name VoiceHost
extends RefCounted
## Schnittstelle, über die der `VoiceAnnouncer` nach außen liest und wirkt: Uhr, lineare Stimmenlautstärke (für TTS) und die
## Meldungen „Ansage beginnt/endet“ (z. B. zum Absenken der Musik). Die Basisklasse tut nichts (Null-Objekt: Uhr 0, volle
## Lautstärke); `ServiceVoiceHost` verbindet sie mit dem `AudioService`, Tests geben eine aufzeichnende Unterklasse.


## Uhr in Sekunden (monoton).
func now() -> float:
	return 0.0


## Lineare Stimmenlautstärke 0..1.
func volume() -> float:
	return 1.0


## Eine Ansage hat begonnen zu sprechen.
func on_speak_started() -> void:
	pass


## Die laufende Ansage ist beendet oder wurde unterbrochen.
func on_speak_ended() -> void:
	pass
