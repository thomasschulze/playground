class_name NormalMode
extends InteractionMode
## Standardmodus: kontextabhängig wählen / bewegen / angreifen / ernten / betreten / entfalten.


func kind() -> Kind:
	return Kind.NORMAL


func is_default() -> bool:
	return true


func allows_drag_select() -> bool:
	return true


## Im Standardmodus gibt es nichts abzubrechen.
func on_cancel() -> bool:
	return false


func _order(hover: HoverInfo) -> ContextOrder:
	return OrderResolver.resolve_order(ctx.world, ctx.player, ctx.selection.own_units(), hover.target, hover.tile)


func cursor(hover: HoverInfo) -> UiCursors.Kind:
	return _order(hover).cursor


func click(hover: HoverInfo) -> void:
	var t := hover.target
	if hover.shift and t != null and t.owner == ctx.player and not t.is_building:
		ctx.selection.toggle(t.id)
		ctx.sounds.select()
		return
	var order := _order(hover)
	if order.select != null:
		var picked: Array[Entity] = [order.select]
		ctx.select(picked)
		return
	if order.commands.is_empty():
		if order.cursor == UiCursors.Kind.NOPE:
			ctx.sounds.error()
		return
	for cmd in order.commands:
		ctx.issue.call(cmd)
	if order.ack == ContextOrder.Ack.ATTACK:
		ctx.sounds.ack_attack()
	elif order.ack == ContextOrder.Ack.MOVE:
		ctx.sounds.ack_move()
