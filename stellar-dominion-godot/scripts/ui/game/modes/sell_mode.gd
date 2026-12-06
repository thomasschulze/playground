class_name SellMode
extends StructureToolMode
## Verkaufswerkzeug der Seitenleiste: jedes eigene Gebäude lässt sich verkaufen.


func kind() -> Kind:
	return Kind.SELL


func _tool_cursor() -> UiCursors.Kind:
	return UiCursors.Kind.SELL


func _command_for(target: Building) -> Dictionary:
	return UiCommands.sell(target.id)
