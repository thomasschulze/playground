class_name RoomView
extends Node2D
## Base script of every room; RoomBuilder builds it from assets/rooms/<area>/<room>/room.json.
## Keeps art, lights and hotspots in step with the game state and answers "what is under the cursor".
## Room-specific behaviour (cockpit dial lamps …) lives in subclasses; plain value displays are
## manifest "readouts" (ValueReadout) and need no subclass.

@export var scene_id := ""
## Free data from room.json "params" for room scripts (e.g. the cockpit's window light colours).
var params: Dictionary = {}

var _stateful: Array[Node] = []
var _hotspots: Array[HotspotArea] = []


func _ready() -> void:
	for node in find_children("*", "", true, false):
		if node is HotspotArea:
			_hotspots.append(node)
		elif node.has_method("refresh"):
			_stateful.append(node)
	if Session.view:
		refresh(Session.view)
	Session.state_changed.connect(_on_state_changed)


func _on_state_changed() -> void:
	if Session.view:
		refresh(Session.view)


## Re-applies the game state to every state-bound node of the room. Subclasses extend this.
func refresh(view: StateView) -> void:
	for node in _stateful:
		node.refresh(view)
	for area in _hotspots:
		area.refresh(view)


## Id of the top-most visible hotspot at `point` (room coordinates), or "".
func hotspot_id_at(point: Vector2) -> String:
	for i in range(_hotspots.size() - 1, -1, -1):
		if _hotspots[i].contains(point):
			return _hotspots[i].hotspot_id
	return ""


func hotspot_area(hotspot_id: String) -> HotspotArea:
	for area in _hotspots:
		if area.hotspot_id == hotspot_id:
			return area
	return null


func active_hotspots() -> Array[HotspotArea]:
	return _hotspots.filter(func(a: HotspotArea) -> bool: return a.active)
