class_name InteractionMode
extends RefCounted
## Basis der Interaktionsmodi des Spielfelds (Zustandsmuster, Port von ui/game/modes/modes.js). Der Controller reicht
## Hover-Infos und Klicks an den aktiven Modus; er entscheidet über Zeigerart und die Wirkung eines Linksklicks.
## Rechtsklick und Esc rufen `on_cancel`: Die Basis kehrt in den `NormalMode` zurück, nur der Normalmodus überschreibt das.

## Art des Modus (für Anzeige und Abfragen; das Verhalten steckt in den Überschreibungen).
enum Kind { NORMAL, ATTACK_MOVE, PLACEMENT, SELL, REPAIR }

var ctx: ModeContext


func _init(context: ModeContext) -> void:
	ctx = context


func kind() -> Kind:
	push_error("InteractionMode.kind: nicht überschrieben (%s)" % get_script().resource_path)
	return Kind.NORMAL


## Ist das der Standardmodus (kontextabhängig wählen/bewegen)?
func is_default() -> bool:
	return false


## Darf mit gedrückter Maustaste ein Auswahlrahmen aufgezogen werden?
func allows_drag_select() -> bool:
	return false


## Rechtsklick oder Esc. Liefert true, wenn der Modus dadurch verlassen wurde; der Standardmodus lässt es unbehandelt
## (Rechtsklick wählt dann ab, Esc öffnet das Menü).
func on_cancel() -> bool:
	ctx.return_to_normal()
	return true


func cursor(_hover: HoverInfo) -> UiCursors.Kind:
	return UiCursors.Kind.DEFAULT


func click(_hover: HoverInfo) -> void:
	pass


## Platzierungsvorschau für die Weltansicht oder null (nur der Platzierungsmodus liefert eine).
func placement(_hover: HoverInfo) -> PlacementPreview:
	return null


## Ist der Modus sinnlos geworden (z. B. Gebäude nicht mehr fertig)?
func expired() -> bool:
	return false
