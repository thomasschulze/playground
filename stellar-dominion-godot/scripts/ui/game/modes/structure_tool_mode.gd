class_name StructureToolMode
extends InteractionMode
## Seitenleisten-Werkzeuge „Verkaufen“ / „Reparieren“: eigene Gebäude anklicken.

## `&"sell"` oder `&"repair"`
var tool: StringName


func _init(context: ModeContext, tool_name: StringName) -> void:
	super(context)
	tool = tool_name


func mode_name() -> StringName:
	return tool


func _valid(target: Entity) -> bool:
	if target == null or not OrderResolver.is_building(target) or target.owner != ctx.player:
		return false
	return tool == &"sell" or target.hp < target.max_hp


func cursor(hover: HoverInfo) -> StringName:
	return tool if _valid(hover.target) else &"nope"


func click(hover: HoverInfo) -> void:
	if not _valid(hover.target):
		ctx.audio.ui_error()
		return
	var target := hover.target as Building
	if tool == &"sell":
		ctx.issue.call({ "type": Protocol.Command.SELL, "id": target.id })
	else:
		ctx.issue.call({ "type": Protocol.Command.SET_REPAIR, "id": target.id, "enabled": not target.repairing })
	ctx.audio.ui_click()
