class_name WorldViewPort
extends RefCounted
## Was das Spielmodell von der Weltansicht braucht: Sim-Ereignisse für Effekte, Zeitvorlauf und die Umrechnung eines
## Radar-Klicks in eine Kachel. Die Szene verdrahtet die echte `WorldView` dahinter; die Basisklasse ist ein Null-Objekt
## (Tests ohne Renderer).

## Ergebnis von `radar_tile` für einen Punkt außerhalb der Karte (gültige Kachelkoordinaten sind nie negativ).
const NO_TILE := Vector2(-1.0, -1.0)


## Gibt ein Sim-Ereignis an die Effekte der Weltansicht.
func handle_event(_event: Dictionary) -> void:
	pass


## Rückt Effekte und Radar um `dt` Sim-Sekunden vor.
func advance(_dt: float) -> void:
	pass


## Kachelposition unter einem Punkt im Radarrechteck des Bildschirms oder `NO_TILE` außerhalb der Karte.
func radar_tile(_x: float, _y: float, _radar: Rect2) -> Vector2:
	return NO_TILE


## Ist `tile` ein Ergebnis von `radar_tile` innerhalb der Karte (also nicht `NO_TILE`)?
static func has_tile(tile: Vector2) -> bool:
	return tile != NO_TILE
