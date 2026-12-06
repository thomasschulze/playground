extends Node2D
## Startszene (Phase 1: schwarzer 640×360-Bildschirm; ab Phase 7 der Titel).


func _draw() -> void:
	draw_rect(Rect2(Vector2.ZERO, Vector2(640, 360)), Color.BLACK)
