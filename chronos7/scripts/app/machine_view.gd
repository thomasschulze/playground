class_name MachineView
extends RefCounted
## Read-only window onto the time machine, safe to hand to rooms and visibility rules.

var _machine: TimeMachine


func _init(machine: TimeMachine) -> void:
	_machine = machine


var charge: int:
	get: return _machine.charge

var slot_count: int:
	get: return _machine.slot_count

var slots: Array[String]:
	get: return _machine.slots

var is_core_full: bool:
	get: return _machine.is_core_full

var location: Destination:
	get: return _machine.location

var selected: Destination:
	get: return _machine.selected

var dial_destinations: Array[Destination]:
	get: return _machine.dial_destinations


func is_visited(destination_id: String) -> bool:
	return _machine.is_visited(destination_id)


func availability(destination_id: String) -> MachineResult:
	return _machine.availability(destination_id)
