class_name ActionContext
extends StateView
## Everything a content handler may do in reaction to the player.

var _events: GameEvents
var _navigator: Navigator
var _control: MachineControl


func _init(state: GameState, world: World, control: MachineControl, events: GameEvents, navigator: Navigator) -> void:
	super(state, world, control)
	_control = control
	_events = events
	_navigator = navigator


## Machine commands (select, engage, insert_resonator, add_charge) plus all MachineView queries.
var control: MachineControl:
	get: return _control


func say(text: String) -> void:
	_events.message_posted.emit(text)


func add_item(item_id: String) -> void:
	_state.add_item(item_id)
	_announce_inventory()


func remove_item(item_id: String) -> void:
	_state.remove_item(item_id)
	_announce_inventory()


## Swaps one carried item for another (branch → torch).
func replace_item(old_id: String, new_id: String) -> void:
	_state.remove_item(old_id)
	_state.add_item(new_id)
	_announce_inventory()


func set_flag(key: String, on := true) -> void:
	_state.set_flag(key, on)
	_events.state_changed.emit()


func set_value(key: String, value_: Variant) -> void:
	_state.set_value(key, value_)
	_events.state_changed.emit()


func go_to(scene_id: String) -> void:
	_navigator.go_to(scene_id)


## Requests a purely visual effect.
func play_effect(effect: VisualEffect.Kind) -> void:
	_events.effect_requested.emit(effect)


## Starts a dialog timeline; its outcome comes back as a dialog signal (GameContent.dialog_handlers).
func start_dialog(timeline: String) -> void:
	_events.dialog_requested.emit(timeline)


func _announce_inventory() -> void:
	_events.inventory_changed.emit(_state.items)
	_events.state_changed.emit()
