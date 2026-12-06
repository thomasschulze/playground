class_name Interaction
extends RefCounted
## The player's verbs: look, use, use item on hotspot, combine items, look at item.
## All feedback flows through the ActionContext. Each verb returns false when the action
## was not possible at all (game over, unknown or hidden target, item not carried).

var _world: World
var _state: GameState
var _context: ActionContext
var _replies: ReplySet


func _init(world: World, state: GameState, context: ActionContext, replies: ReplySet) -> void:
	_world = world
	_state = state
	_context = context
	_replies = replies


func look(hotspot_id: String) -> bool:
	var hotspot := _find(hotspot_id)
	if hotspot == null:
		return false
	_state.record_click()
	_run(hotspot.look if hotspot.look != null else _replies.look(hotspot.name))
	return true


func use(hotspot_id: String) -> bool:
	var hotspot := _find(hotspot_id)
	if hotspot == null:
		return false
	_state.record_click()
	if hotspot.is_exit:
		_context.go_to(hotspot.exit_target(_context))
	elif hotspot.use != null:
		_run(hotspot.use)
	elif hotspot.is_pick_up:
		_context.add_item(hotspot.pick_up_item)
		_context.set_flag(HotspotDef.picked_up_flag(hotspot.pick_up_item))
		_context.say(hotspot.pick_up_text)
	else:
		_context.say(_replies.use(hotspot.name))
	return true


func use_item_on(item_id: String, hotspot_id: String) -> bool:
	var hotspot := _find(hotspot_id)
	if hotspot == null or not _state.has_item(item_id):
		return false
	_state.record_click()
	if hotspot.use_with.has(item_id):
		_run(hotspot.use_with[item_id])
	elif hotspot.accepts_item.is_valid() and hotspot.accepts_item.call(_context, item_id):
		hotspot.on_accepted_item.call(_context, item_id)
	else:
		_context.say(_replies.wrong_item(_world.item(item_id).name, hotspot.name))
	return true


func combine(first_id: String, second_id: String) -> bool:
	if not _can_act() or not _state.has_item(first_id) or not _state.has_item(second_id):
		return false
	_state.record_click()
	var first := _world.item(first_id)
	if first_id == second_id:
		_context.say(_replies.same_item(first.name))
		return true
	var recipe := _world.combination(first_id, second_id)
	if recipe == null:
		_context.say(_replies.cannot_combine(first.name, _world.item(second_id).name))
		return true
	if recipe.produces_item:
		_context.remove_item(first_id)
		_context.remove_item(second_id)
		_context.add_item(recipe.result_id)
	_context.say(recipe.text)
	return true


func look_item(item_id: String) -> bool:
	if not _can_act() or not _state.has_item(item_id):
		return false
	_state.record_click()
	_context.say(_world.item(item_id).look)
	return true


## Outcome of a dialog timeline (e.g. the right password was chosen).
func handle_dialog_signal(signal_name: String) -> bool:
	var handler := _world.dialog_handler(signal_name)
	if not handler.is_valid() or not _can_act():
		return false
	handler.call(_context)
	return true


func _can_act() -> bool:
	return not _state.is_finished


func _find(hotspot_id: String) -> HotspotDef:
	if not _can_act():
		return null
	return _context.visible_hotspot(hotspot_id)


func _run(reaction: Variant) -> void:
	if reaction is Callable:
		reaction.call(_context)
	else:
		_context.say(String(reaction))
