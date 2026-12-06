class_name GameSession
extends RefCounted
## One play-through, wired from content. Engine-agnostic: no nodes, no Dialogic, testable headless.

var events := GameEvents.new()
var view: StateView
var interaction: Interaction
var story: Dictionary
var world: World
var intro_timeline: String
var ending_timeline: String
var ending_scene_id: String

var _state: GameState
var _machine: TimeMachine
var _clock: Callable


## Builds a fresh session. `clock` returns milliseconds; `saved` restores a SaveService snapshot.
static func create(content: GameContent, clock: Callable, saved: Dictionary = {}) -> GameSession:
	var session := GameSession.new()
	session._wire(content, clock, saved)
	return session


func _wire(content: GameContent, clock: Callable, saved: Dictionary) -> void:
	_clock = clock
	story = content.story
	intro_timeline = content.intro_timeline
	ending_timeline = content.ending_timeline
	ending_scene_id = content.ending_scene_id
	world = World.new(content)
	var now: int = clock.call()
	_state = GameState.from_dict(saved["state"], now) if saved.has("state") else _fresh_state(content, now)
	_machine = TimeMachine.new(content.destinations, content.origin_id, content.core_slot_count)
	if saved.has("machine"):
		_machine.restore(saved["machine"])
	var navigator := Navigator.new(world, _state, events)
	var travel := TravelService.new(_machine, _state, events, clock)
	var control := MachineControl.new(_machine, travel, events)
	var context := ActionContext.new(_state, world, control, events, navigator)
	view = StateView.new(_state, world, MachineView.new(_machine))
	interaction = Interaction.new(world, _state, context, content.replies)


static func _fresh_state(content: GameContent, now: int) -> GameState:
	var state := GameState.new(content.start_scene_id, now)
	for key: String in content.initial_values:
		state.set_value(key, content.initial_values[key])
	return state


## Serializable snapshot for SaveService.
func snapshot() -> Dictionary:
	return {"state": _state.to_dict(_clock.call()), "machine": _machine.to_dict()}
