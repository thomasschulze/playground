class_name StateView
extends RefCounted
## Read-only queries about the running game, for visibility rules and rooms.

var _state: GameState
var _world: World
var _machine: MachineView


func _init(state: GameState, world: World, machine: MachineView) -> void:
	_state = state
	_world = world
	_machine = machine


var machine: MachineView:
	get: return _machine

var scene_id: String:
	get: return _state.scene_id

var current_scene: SceneDef:
	get: return _world.scene(_state.scene_id)

var is_finished: bool:
	get: return _state.is_finished

var items: Array[String]:
	get: return _state.items


## Strict boolean progress flag.
func flag(key: String) -> bool:
	return _state.flag(key)


## Non-boolean state, e.g. keypad digits.
func value(key: String, fallback: Variant = null) -> Variant:
	return _state.value(key, fallback)


func has_item(item_id: String) -> bool:
	return _state.has_item(item_id)


func item(item_id: String) -> ItemDef:
	return _world.item(item_id)


## Hotspots of the current scene the player can interact with right now.
func visible_hotspots() -> Array[HotspotDef]:
	var result: Array[HotspotDef] = []
	for hotspot in current_scene.hotspots:
		if hotspot.is_visible_in(self):
			result.append(hotspot)
	return result


## The visible hotspot with that id in the current scene, or null.
func visible_hotspot(hotspot_id: String) -> HotspotDef:
	for hotspot in visible_hotspots():
		if hotspot.id == hotspot_id:
			return hotspot
	return null
