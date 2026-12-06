class_name TimeMachine
extends RefCounted
## Domain model of CHRONOS-7: destinations, resonator core, charge and jump rules.

var _destinations: Dictionary = {}  # id -> Destination, insertion ordered
var _slot_count: int
var _slots: Array[String] = []
var _charge := 0
var _selected_id := ""
var _location_id: String
var _visited: Dictionary = {}  # id -> true


func _init(destinations: Array[Destination], origin_id: String, slot_count: int) -> void:
	for destination in destinations:
		_destinations[destination.id] = destination
	assert(_destinations.has(origin_id), "Unbekannter Startort: %s" % origin_id)
	_location_id = origin_id
	_slot_count = slot_count


var charge: int:
	get: return _charge

var slot_count: int:
	get: return _slot_count

## Item ids of the inserted resonators, in insertion order.
var slots: Array[String]:
	get: return _slots.duplicate()

var is_core_full: bool:
	get: return _slots.size() >= _slot_count

var location: Destination:
	get: return _destinations[_location_id]

var selected: Destination:
	get: return _destinations.get(_selected_id) if not _selected_id.is_empty() else null

## Destinations shown on the cockpit dial, in declaration order.
var dial_destinations: Array[Destination]:
	get:
		var result: Array[Destination] = []
		for destination: Destination in _destinations.values():
			if destination.is_on_dial:
				result.append(destination)
		return result


func is_visited(destination_id: String) -> bool:
	return _visited.has(destination_id)


func destination(destination_id: String) -> Destination:
	return _destinations.get(destination_id)


## Whether the destination may be selected right now.
func availability(destination_id: String) -> MachineResult:
	var target: Destination = _destinations.get(destination_id)
	if target == null or not target.is_on_dial:
		return MachineResult.refused(MachineResult.Refusal.UNKNOWN_DESTINATION)
	if destination_id == _location_id:
		return MachineResult.refused(MachineResult.Refusal.ALREADY_HERE)
	if _visited.has(destination_id):
		return MachineResult.refused(MachineResult.Refusal.VISITED)
	if target.requires_full_core and not is_core_full:
		return MachineResult.refused(MachineResult.Refusal.NEEDS_FULL_CORE)
	var result := MachineResult.accepted()
	result.destination = target
	return result


func add_charge(amount := 1) -> void:
	_charge += amount


## Puts a resonator into the next free slot; each resonator adds one charge.
func insert_resonator(item_id: String) -> MachineResult:
	if _slots.has(item_id):
		return MachineResult.refused(MachineResult.Refusal.ALREADY_INSERTED)
	if is_core_full:
		return MachineResult.refused(MachineResult.Refusal.CORE_FULL)
	_slots.append(item_id)
	_charge += 1
	var result := MachineResult.accepted()
	result.filled = _slots.size()
	return result


func select(destination_id: String) -> MachineResult:
	var result := availability(destination_id)
	if result.ok:
		_selected_id = destination_id
	return result


## Jumps to the selected destination, consuming one charge.
func engage() -> MachineResult:
	if _selected_id.is_empty():
		return MachineResult.refused(MachineResult.Refusal.NO_DESTINATION)
	if _charge < 1:
		return MachineResult.refused(MachineResult.Refusal.NO_CHARGE)
	var result := MachineResult.accepted()
	result.origin = location
	result.destination = _destinations[_selected_id]
	_visited[_location_id] = true
	_location_id = _selected_id
	_selected_id = ""
	_charge -= 1
	return result


func to_dict() -> Dictionary:
	return {
		"slots": _slots.duplicate(),
		"charge": _charge,
		"selected": _selected_id,
		"location": _location_id,
		"visited": _visited.keys(),
	}


func restore(data: Dictionary) -> void:
	_slots.clear()
	for id: String in data.get("slots", []):
		_slots.append(id)
	_charge = data.get("charge", 0)
	_selected_id = data.get("selected", "")
	var location_id: String = data.get("location", _location_id)
	if _destinations.has(location_id):
		_location_id = location_id
	_visited.clear()
	for id: String in data.get("visited", []):
		_visited[id] = true
