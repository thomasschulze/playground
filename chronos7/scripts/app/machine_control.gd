class_name MachineControl
extends MachineView
## Machine commands offered to content handlers. Jumping goes through the TravelService.

var _travel: TravelService
var _events: GameEvents


func _init(machine: TimeMachine, travel: TravelService, events: GameEvents) -> void:
	super(machine)
	_travel = travel
	_events = events


func add_charge(amount := 1) -> void:
	_machine.add_charge(amount)
	_events.state_changed.emit()


func insert_resonator(item_id: String) -> MachineResult:
	var result := _machine.insert_resonator(item_id)
	if result.ok:
		_events.state_changed.emit()
	return result


func select(destination_id: String) -> MachineResult:
	var result := _machine.select(destination_id)
	if result.ok:
		_events.state_changed.emit()
	return result


func engage() -> MachineResult:
	return _travel.engage()
