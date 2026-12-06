class_name AttackMoveMode
extends InteractionMode
## Einmaliger Angriffsbewegungs-Befehl (Taste A).


func kind() -> Kind:
	return Kind.ATTACK_MOVE


func _order(hover: HoverInfo) -> ContextOrder:
	return OrderResolver.resolve_attack_move(ctx.world, ctx.player, ctx.selection.own_units(), hover.target, hover.tile)


func cursor(hover: HoverInfo) -> UiCursors.Kind:
	return _order(hover).cursor


func click(hover: HoverInfo) -> void:
	var order := _order(hover)
	if order.commands.is_empty():
		ctx.sounds.error()
		return
	order.execute(ctx) # der Auflöser quittiert hier immer mit dem Angriffston
	ctx.return_to_normal()


func expired() -> bool:
	return ctx.selection.own_units().is_empty()
