class_name HudState
extends RefCounted
## Was die Einblendungen im Spielfeld (`HudView`) vom Spielbildschirm brauchen, als schmale Datenstruktur statt des ganzen
## `GameScreenModel`. Das Modell hält eine Instanz und füllt sie vor jedem Zeichnen neu (`GameScreenModel.hud_state`).

## Lage der Mission: Ziele, Timer, Ernte-Fortschritt
var mission: MissionState
## Gewählte Entities (nur lebende)
var selected: Array[Entity] = []
## Pause per Taste (P) ohne offenes Menü: großes „PAUSE“ statt der Tempo-Anzeige
var show_pause: bool = false
## Spieltempo (1 = Echtzeit)
var game_speed: float = 1.0
## Nachrichtenprotokoll unten links
var messages: MessageLog
## Aktiver Auswahlrahmen in Bildschirmpixeln (leeres Rechteck = keiner)
var drag_rect: Rect2i = Rect2i()
## `Protocol.MissionStatus.RUNNING` oder das erkannte Ergebnis (Endbanner)
var end_status: StringName = Protocol.MissionStatus.RUNNING
## Sekunden seit dem Missionsende
var end_time: float = 0.0


func has_ended() -> bool:
	return end_status != Protocol.MissionStatus.RUNNING
