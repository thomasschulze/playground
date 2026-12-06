class_name StructureToolMode
extends InteractionMode
## Seitenleisten-Werkzeuge „Verkaufen“ / „Reparieren“: eigene Gebäude anklicken.

## `Kind.SELL` oder `Kind.REPAIR`
var tool: Kind


func _init(context: ModeContext, tool_kind: Kind) -> void:
	super(context)
	assert(tool_kind == Kind.SELL or tool_kind == Kind.REPAIR, "StructureToolMode: nur SELL oder REPAIR")
	tool = tool_kind


func kind() -> Kind:
	return tool


func _valid(target: Entity) -> bool:
	if target == null or not target.is_building or target.owner != ctx.player:
		return false
	return tool == Kind.SELL or target.hp < target.max_hp


func cursor(hover: HoverInfo) -> UiCursors.Kind:
	if not _valid(hover.target):
		return UiCursors.Kind.NOPE
	return UiCursors.Kind.SELL if tool == Kind.SELL else UiCursors.Kind.REPAIR


func click(hover: HoverInfo) -> void:
	if not _valid(hover.target):
		ctx.sounds.error()
		return
	var target := hover.target as Building
	if tool == Kind.SELL:
		ctx.issue.call({ "type": Protocol.Command.SELL, "id": target.id })
	else:
		ctx.issue.call({ "type": Protocol.Command.SET_REPAIR, "id": target.id, "enabled": not target.repairing })
	ctx.sounds.click()
