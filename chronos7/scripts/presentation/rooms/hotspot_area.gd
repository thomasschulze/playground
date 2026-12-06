class_name HotspotArea
extends Area2D
## Clickable region of a room, bound by `hotspot_id` to a HotspotDef in content/logic.
## The polygon of the child CollisionPolygon2D is the click shape; `linked_art` nodes (e.g. an item lying
## around) are shown only while the hotspot is visible in the game state.

@export var hotspot_id := ""
@export var linked_art: Array[NodePath] = []

var active := true


## Polygon in room coordinates.
func room_polygon() -> PackedVector2Array:
	var result := PackedVector2Array()
	for child in get_children():
		if child is CollisionPolygon2D:
			var xf: Transform2D = get_transform() * child.get_transform()
			for p in (child as CollisionPolygon2D).polygon:
				result.append(xf * p)
	return result


func contains(point: Vector2) -> bool:
	return active and Geometry2D.is_point_in_polygon(point, room_polygon())


func center() -> Vector2:
	var poly := room_polygon()
	var sum := Vector2.ZERO
	for p in poly:
		sum += p
	return sum / maxf(1.0, poly.size())


func refresh(view: StateView) -> void:
	active = view.visible_hotspot(hotspot_id) != null
	for path in linked_art:
		var node := get_node_or_null(path) as CanvasItem
		if node:
			node.visible = active
