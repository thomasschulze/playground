class_name GameState
extends RefCounted
## Mutable progress of one play session: location, flags and values, inventory, statistics.

var _flags: Dictionary = {}  # String -> true (used as a set)
var _values: Dictionary = {}  # String -> Variant
var _inventory := Inventory.new()
var _scene_id: String
var _started_msec: int
var _finished_msec := -1
var _jumps := 0
var _clicks := 0


func _init(start_scene_id: String, started_msec: int) -> void:
	_scene_id = start_scene_id
	_started_msec = started_msec


var scene_id: String:
	get: return _scene_id

var is_finished: bool:
	get: return _finished_msec >= 0

var items: Array[String]:
	get: return _inventory.list()


func move_to(scene_id_: String) -> void:
	_scene_id = scene_id_


## Strict boolean progress flag.
func flag(key: String) -> bool:
	return _flags.has(key)


func set_flag(key: String, on := true) -> void:
	if on:
		_flags[key] = true
	else:
		_flags.erase(key)


## Non-boolean state such as keypad digits; `fallback` when unset. Returns a deep copy, so callers
## cannot change the state behind set_value()'s back.
func value(key: String, fallback: Variant = null) -> Variant:
	var v: Variant = _values.get(key, fallback)
	return v.duplicate(true) if v is Array or v is Dictionary else v


func set_value(key: String, value_: Variant) -> void:
	_values[key] = value_


func has_item(item_id: String) -> bool:
	return _inventory.has(item_id)


func add_item(item_id: String) -> void:
	_inventory.add(item_id)


func remove_item(item_id: String) -> void:
	_inventory.remove(item_id)


func record_click() -> void:
	_clicks += 1


func record_jump() -> void:
	_jumps += 1


func finish(at_msec: int) -> void:
	_finished_msec = at_msec


## Statistics for the ending screen.
func summary(now_msec: int) -> Dictionary:
	var end := _finished_msec if is_finished else now_msec
	return {"jumps": _jumps, "clicks": _clicks, "seconds": roundi((end - _started_msec) / 1000.0)}


func to_dict(now_msec: int) -> Dictionary:
	return {
		"flags": _flags.keys(),
		"values": _values.duplicate(true),
		"items": _inventory.list(),
		"scene_id": _scene_id,
		"elapsed_msec": now_msec - _started_msec,
		"jumps": _jumps,
		"clicks": _clicks,
	}


static func from_dict(data: Dictionary, now_msec: int) -> GameState:
	var state := GameState.new(data.get("scene_id", ""), now_msec - data.get("elapsed_msec", 0))
	for key: String in data.get("flags", []):
		state.set_flag(key)
	var values: Dictionary = data.get("values", {})
	for key: String in values:
		state.set_value(key, values[key])
	state._inventory.restore(data.get("items", []))
	state._jumps = data.get("jumps", 0)
	state._clicks = data.get("clicks", 0)
	return state
