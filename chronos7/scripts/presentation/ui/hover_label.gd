class_name HoverLabel
extends Label
## Name of what is under the cursor ("Wanduhr", "Benutze Ersatzsicherung mit Sicherungskasten"),
## drawn with the outlined pixel font just above the cursor and kept inside the screen.
## `top` is the first free row (below an open inventory bar), so the label never hides under it.

var top := 2.0

func _ready() -> void:
	add_theme_font_override("font", load(PixelUI.FONT_OUTLINE))
	add_theme_color_override("font_color", PixelUI.LIGHT)
	mouse_filter = Control.MOUSE_FILTER_IGNORE
	horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER


func clear() -> void:
	text = ""
	visible = false


func show_text(value: String, at: Vector2, highlight := false) -> void:
	text = value
	visible = not value.is_empty()
	if not visible:
		return
	add_theme_color_override("font_color", PixelUI.AMBER if highlight else PixelUI.LIGHT)
	size = Vector2.ZERO
	reset_size()
	var screen := get_viewport_rect().size
	var pos := at + Vector2(-size.x / 2.0, -size.y - 8.0)
	if pos.y < top:
		pos.y = maxf(at.y + 12.0, top)
	pos.x = clampf(pos.x, 2.0, screen.x - size.x - 2.0)
	position = pos.round()
