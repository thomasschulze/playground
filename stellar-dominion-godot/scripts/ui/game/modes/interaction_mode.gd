class_name InteractionMode
extends RefCounted
## Basis der Interaktionsmodi des Spielfelds (Zustandsmuster, Port von ui/game/modes/modes.js). Der Controller reicht
## Hover-Infos und Klicks an den aktiven Modus; er entscheidet über Zeigerart und die Wirkung eines Linksklicks.
## Rechtsklick und Esc führen immer zurück in den `NormalMode` (erledigt der Controller).

var ctx: ModeContext


func _init(context: ModeContext) -> void:
	ctx = context


func mode_name() -> StringName:
	return &"base"


func cursor(_hover: HoverInfo) -> StringName:
	return UiCursors.Kind.DEFAULT


func click(_hover: HoverInfo) -> void:
	pass


## Platzierungs-Overlay für die Weltansicht (`{item, tx, ty, valid, player}`) oder leer.
func placement(_hover: HoverInfo) -> Dictionary:
	return {}


## Ist der Modus sinnlos geworden (z. B. Gebäude nicht mehr fertig)?
func expired() -> bool:
	return false
