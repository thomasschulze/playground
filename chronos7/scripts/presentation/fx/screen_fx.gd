class_name ScreenFx
extends CanvasLayer
## Full-screen flashes, fades and the screen shake of the room layer.

var shake_target: Node2D
var _rect: ColorRect
var _shake := 0.0


func _ready() -> void:
	layer = 15
	_rect = ColorRect.new()
	_rect.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	_rect.color = Color(1, 1, 1, 0)
	_rect.mouse_filter = Control.MOUSE_FILTER_IGNORE
	add_child(_rect)


func flash(color := Color.WHITE, duration := 0.35) -> void:
	_rect.color = color
	var tw := create_tween()
	tw.tween_property(_rect, "color:a", 0.0, duration)


## Lightning: two white strokes, a shake and a bluish afterglow.
func lightning() -> void:
	_rect.color = Color(1, 1, 1, 0.95)
	var tw := create_tween()
	tw.tween_property(_rect, "color:a", 0.0, 0.08)
	tw.tween_property(_rect, "color", Color(0.85, 0.9, 1.0, 0.8), 0.04)
	tw.tween_property(_rect, "color:a", 0.0, 0.5)
	shake(5.0)


func fade_out(duration := 0.18) -> void:
	_rect.color = Color(0, 0, 0, _rect.color.a if _rect.color.r == 0.0 else 0.0)
	var tw := create_tween()
	tw.tween_property(_rect, "color:a", 1.0, duration)
	await tw.finished


func fade_in(duration := 0.25) -> void:
	_rect.color = Color(0, 0, 0, 1)
	var tw := create_tween()
	tw.tween_property(_rect, "color:a", 0.0, duration)
	await tw.finished


func shake(amount := 3.0) -> void:
	_shake = maxf(_shake, amount)


func _process(delta: float) -> void:
	if shake_target == null:
		return
	if _shake > 0.05:
		shake_target.position = Vector2(randf_range(-_shake, _shake), randf_range(-_shake, _shake)).round()
		_shake = lerpf(_shake, 0.0, delta * 8.0)
	elif shake_target.position != Vector2.ZERO:
		shake_target.position = Vector2.ZERO
		_shake = 0.0
