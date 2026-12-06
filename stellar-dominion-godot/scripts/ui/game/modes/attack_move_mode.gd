class_name AttackMoveMode
extends InteractionMode
## Einmaliger Angriffsbewegungs-Befehl (Taste A).


func mode_name() -> StringName:
	return &"attackMove"


func _order(hover: HoverInfo) -> ContextOrder:
	return OrderResolver.resolve_attack_move(ctx.world, ctx.player, ctx.selection.own_units(), hover.target, hover.tile)


func cursor(hover: HoverInfo) -> StringName:
	return _order(hover).cursor


func click(hover: HoverInfo) -> void:
	var order := _order(hover)
	if order.commands.is_empty():
		ctx.audio.ui_error()
		return
	for cmd in order.commands:
		ctx.issue.call(cmd)
	ctx.audio.ui_ack_attack()
	ctx.set_mode.call(NormalMode.new(ctx))


func expired() -> bool:
	return ctx.selection.own_units().is_empty()
