class_name StatBar
extends Control
## Balken mit Text (LP-, EP-Balken der Spielerplakette): Füllung, optionaler Schild-Überzug, zentrierte Beschriftung.

var fill_color := UiStyle.HP
var back_color := Color("#2a1416")
var fraction := 1.0
var shield_fraction := 0.0
var text := ""
var font_size := 13


func _init(height: float = 18.0) -> void:
	custom_minimum_size = Vector2(190, height)
	mouse_filter = Control.MOUSE_FILTER_IGNORE


func set_values(p_fraction: float, p_text: String, p_shield: float = 0.0) -> void:
	fraction = clampf(p_fraction, 0.0, 1.0)
	shield_fraction = clampf(p_shield, 0.0, 1.0)
	text = p_text
	queue_redraw()


func _draw() -> void:
	var r := Rect2(Vector2.ZERO, size)
	draw_rect(r, Color("#05060a"))
	var inner := r.grow(-1)
	draw_rect(inner, back_color)
	draw_rect(Rect2(inner.position, Vector2(inner.size.x * fraction, inner.size.y)), fill_color)
	if shield_fraction > 0.0:
		draw_rect(Rect2(inner.position + Vector2(0, inner.size.y - 3), Vector2(inner.size.x * shield_fraction, 3)), UiStyle.SHIELD)
	var f := UiStyle.FONT
	var w := f.get_string_size(text, HORIZONTAL_ALIGNMENT_LEFT, -1, font_size).x
	var pos := Vector2(roundf((size.x - w) / 2.0), roundf(size.y / 2.0 + font_size * 0.35))
	draw_string_outline(f, pos, text, HORIZONTAL_ALIGNMENT_LEFT, -1, font_size, 3, Color.BLACK)
	draw_string(f, pos, text, HORIZONTAL_ALIGNMENT_LEFT, -1, font_size, Color.WHITE)
