class_name StructureToolMode
extends InteractionMode
## Basis der Seitenleisten-Werkzeuge „Verkaufen“ und „Reparieren“ (`SellMode`, `RepairMode`): eigene Gebäude anklicken.
## Die Unterklassen legen fest, welche Gebäude infrage kommen, welche Zeigerart sie zeigen und welcher Befehl ausgegeben wird.


## Kommt das Gebäude unter dem Zeiger für das Werkzeug infrage? (Standard: jedes eigene Gebäude.)
func _valid(target: Entity) -> bool:
	return target != null and target.is_building and target.owner == ctx.player


## Zeigerart über einem gültigen Ziel.
func _tool_cursor() -> UiCursors.Kind:
	push_error("StructureToolMode._tool_cursor: nicht überschrieben (%s)" % get_script().resource_path)
	return UiCursors.Kind.DEFAULT


## Befehl für das (gültige) Gebäude.
func _command_for(_target: Building) -> Dictionary:
	push_error("StructureToolMode._command_for: nicht überschrieben (%s)" % get_script().resource_path)
	return {}


func cursor(hover: HoverInfo) -> UiCursors.Kind:
	return _tool_cursor() if _valid(hover.target) else UiCursors.Kind.NOPE


func click(hover: HoverInfo) -> void:
	if not _valid(hover.target):
		ctx.sounds.error()
		return
	ctx.issue_command(_command_for(hover.target as Building))
	ctx.sounds.click()
