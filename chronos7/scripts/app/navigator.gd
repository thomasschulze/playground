class_name Navigator
extends RefCounted
## Moves the player between scenes.

var _world: World
var _state: GameState
var _events: GameEvents


func _init(world: World, state: GameState, events: GameEvents) -> void:
	_world = world
	_state = state
	_events = events


func go_to(scene_id: String) -> void:
	assert(_world.has_scene(scene_id), "Unbekannte Szene: %s" % scene_id)
	_state.move_to(scene_id)
	_events.scene_changed.emit(scene_id)
	_events.state_changed.emit()
