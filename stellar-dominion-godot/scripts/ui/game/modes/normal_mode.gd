class_name NormalMode
extends InteractionMode
## Standardmodus: kontextabhängig wählen / bewegen / angreifen / ernten / betreten / entfalten.


func mode_name() -> StringName:
	return &"normal"


func _order(hover: HoverInfo) -> ContextOrder:
	return OrderResolver.resolve_order(ctx.world, ctx.player, ctx.selection.own_units(), hover.target, hover.tile)


func cursor(hover: HoverInfo) -> StringName:
	return _order(hover).cursor


func click(hover: HoverInfo) -> void:
	var t := hover.target
	if hover.shift and t != null and t.owner == ctx.player and not t.is_building:
		ctx.selection.toggle(t.id)
		ctx.audio.ui_select()
		return
	var order := _order(hover)
	if order.select != null:
		ctx.select_entities.call([order.select])
		return
	if order.commands.is_empty():
		if order.cursor == UiCursors.Kind.NOPE:
			ctx.audio.ui_error()
		return
	for cmd in order.commands:
		ctx.issue.call(cmd)
	if order.ack == &"attack":
		ctx.audio.ui_ack_attack()
	elif order.ack == &"move":
		ctx.audio.ui_ack_move()
