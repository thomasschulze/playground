class_name TitleScreen
extends Control
## Title over the live, dimmed lab: logo, subtitle, "Neues Experiment" / "Experiment fortsetzen".

signal start_pressed
signal continue_pressed

var _t := 0.0
var _logo: TextureRect


func _ready() -> void:
	set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	mouse_filter = Control.MOUSE_FILTER_STOP
	var story := Session.story
	var shade := TextureRect.new()
	var grad := Gradient.new()
	grad.offsets = PackedFloat32Array([0.0, 0.45, 1.0])
	grad.colors = PackedColorArray([Color(0.02, 0.01, 0.06, 0.92), Color(0.02, 0.01, 0.06, 0.55), Color(0.02, 0.01, 0.06, 0.9)])
	var gt := GradientTexture2D.new()
	gt.gradient = grad
	gt.fill_from = Vector2(0, 0)
	gt.fill_to = Vector2(0, 1)
	gt.width = 4
	gt.height = 64
	shade.texture = gt
	shade.stretch_mode = TextureRect.STRETCH_SCALE
	shade.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	shade.mouse_filter = Control.MOUSE_FILTER_IGNORE
	add_child(shade)
	_logo = PixelUI.texture_rect("res://assets/ui/logo.png")
	add_child(_logo)
	_logo.position = (Vector2(240, 58) - _logo.texture.get_size() / 2).round()
	var sub := PixelUI.label(story["subtitle"], PixelUI.FONT_OUTLINE, PixelUI.CYAN)
	sub.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	sub.position = Vector2(0, 84)
	sub.size = Vector2(480, 16)
	add_child(sub)
	var box := VBoxContainer.new()
	box.add_theme_constant_override("separation", 4)
	add_child(box)
	if Session.has_save:
		var cont := Button.new()
		cont.text = story["continue"]
		cont.pressed.connect(func() -> void: continue_pressed.emit())
		box.add_child(cont)
	var start := Button.new()
	start.text = story["start"]
	start.pressed.connect(func() -> void: start_pressed.emit())
	box.add_child(start)
	box.reset_size()
	box.position = Vector2(240 - box.size.x / 2, 150).round()
	var hint := PixelUI.label(story["controls"], PixelUI.FONT_TEXT, PixelUI.DIM)
	hint.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
	hint.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	hint.position = Vector2(18, 220)
	hint.size = Vector2(444, 46)
	add_child(hint)


func _process(delta: float) -> void:
	_t += delta
	_logo.position.y = round(58 - _logo.texture.get_size().y / 2 + sin(_t * 1.6) * 1.5)
