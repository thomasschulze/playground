class_name HotspotOverlay
extends Node2D
## While active (key H held or the hotspot icon toggled): outlines every visible hotspot of the room
## and marks its centre, so nothing has to be found by pixel hunting.

var room: RoomView
var active := false:
	set(value):
		active = value
		queue_redraw()

var _t := 0.0


func _process(delta: float) -> void:
	if active:
		_t += delta
		queue_redraw()


func _draw() -> void:
	if not active or room == null:
		return
	var pulse := 0.55 + 0.45 * sin(_t * 5.0)
	for area in room.active_hotspots():
		var poly := area.room_polygon()
		if poly.size() < 3:
			continue
		var closed := poly.duplicate()
		closed.append(poly[0])
		draw_polyline(closed, Color(0.28, 0.85, 0.9, 0.35 * pulse), 1.0)
		var c := area.center().round()
		draw_rect(Rect2(c - Vector2(1, 1), Vector2(3, 3)), Color(1, 0.9, 0.5, pulse))
