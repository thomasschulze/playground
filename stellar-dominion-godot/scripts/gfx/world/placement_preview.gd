class_name PlacementPreview
extends RefCounted
## Vorschau eines zu platzierenden Gebäudes über der Weltansicht: welches Gebäude, wo (obere linke Kachel), ob der Platz frei ist
## und wem es gehört (Teamfarbe). `OverlayRenderer.draw_placement` zeichnet sie; die UI erzeugt sie aus dem Platzierungsmodus.

## Gebäudeschlüssel (`BuildingDefs.BUILDINGS`)
var item: String
## Obere linke Kachel des Fußabdrucks
var tile: Vector2i
## Darf hier gebaut werden (färbt alle Kacheln grün oder rot, wenn `cells` leer ist)
var valid: bool
## Besitzer (Teamfarbe der Vorschau)
var player: int
## Optional je Kachel des Fußabdrucks (zeilenweise, `breite * höhe`) gültig oder nicht; leer = alle gleich `valid`
var cells: Array[bool] = []


func _init(building_item: String, top_left: Vector2i, is_valid: bool, owner_player: int = 0) -> void:
	item = building_item
	tile = top_left
	valid = is_valid
	player = owner_player
