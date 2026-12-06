class_name WorldViewPort
extends RefCounted
## Was das Spielmodell von der Weltansicht braucht: Sim-Ereignisse für Effekte, Zeitvorlauf und die Umrechnung eines
## Radar-Klicks in eine Kachel. Die Szene verdrahtet die echte `WorldView` dahinter; die Basisklasse ist ein Null-Objekt
## (Tests ohne Renderer).


## Gibt ein Sim-Ereignis an die Effekte der Weltansicht.
func handle_event(_event: Dictionary) -> void:
	pass


## Rückt Effekte und Radar um `dt` Sim-Sekunden vor.
func advance(_dt: float) -> void:
	pass


## Kachelposition (`Vector2`) unter einem Punkt im Radarrechteck des Bildschirms oder `null` außerhalb der Karte.
func radar_tile(_x: float, _y: float, _radar: Rect2) -> Variant:
	return null
