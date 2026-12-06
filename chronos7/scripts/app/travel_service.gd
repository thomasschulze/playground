class_name TravelService
extends RefCounted
## Performs a jump: updates machine and statistics, announces travel and, at the final destination, the ending.

var _machine: TimeMachine
var _state: GameState
var _events: GameEvents
var _clock: Callable  # () -> int msec


func _init(machine: TimeMachine, state: GameState, events: GameEvents, clock: Callable) -> void:
	_machine = machine
	_state = state
	_events = events
	_clock = clock


func engage() -> MachineResult:
	var result := _machine.engage()
	if not result.ok:
		return result
	_state.record_jump()
	_events.state_changed.emit()
	_events.travel_started.emit(result.origin, result.destination)
	if result.destination.is_final:
		var now: int = _clock.call()
		_state.finish(now)
		_events.game_finished.emit(_state.summary(now))
	return result
