class_name RenderContext
extends RefCounted
## Gemeinsamer, lesender Zustand der Weltzeichner (`EntityRenderer` und Co.): die Welt als `SimView`, die Sprite-Bank,
## die Kristallfarbe der Karte, die Animationszeit, der sichtbare Ausschnitt und die Auswahl-/Hover-Optionen des Betrachters.
## `WorldView` aktualisiert die Felder je Bild; die Zeichner lesen nur.

var world: SimView
var bank: SpriteBank
## Kristallfarbe der Karte (Atlas-Schlüsselteil, z. B. `"cyan"`).
var crystal_key := "cyan"
## Animationszeit in Sekunden (läuft über `WorldView.advance`).
var time := 0.0
## Sichtbarer Ausschnitt in Weltpixeln (an die Kartengröße geklemmt).
var view := Rect2(0, 0, 496, 360)
## Der betrachtende Spieler (Nebel, Bündnisse, Sichtbarkeit von Texten).
var player := 0
## Gewählte Entity-Ids (id → true).
var selection: Dictionary = {}
var hover_id := 0
var show_health_all := false


func _init(sim: SimView, sprite_bank: SpriteBank, crystal: String) -> void:
	world = sim
	bank = sprite_bank
	crystal_key = crystal


## Teamfarbname (`"blue"`, `"red"` …) des Besitzers; Neutrale und Unbekannte zeigen Gelb.
func color_name_of(owner: int) -> String:
	if owner >= 0 and owner < world.players.size():
		return world.players[owner].color
	return "yellow"


## Gehört `owner` zum Bündnis des betrachtenden Spielers (oder ist er es selbst)?
func is_friendly(owner: int) -> bool:
	return not world.are_enemies(owner, player)


## Ganzzahliger Ursprung des Ausschnitts: obere linke Ecke in Weltpixeln.
func origin() -> Vector2i:
	return Vector2i(roundi(view.position.x), roundi(view.position.y))
