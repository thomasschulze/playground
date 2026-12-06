class_name MenuPanel
extends Control
## In-game menu: continue, new game, fullscreen, pixel-exact scaling, quit (not on the web).

signal resume_pressed
signal new_game_pressed

var _integer: Button


func _ready() -> void:
	set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	mouse_filter = Control.MOUSE_FILTER_STOP
	var dim := ColorRect.new()
	dim.color = Color(0.02, 0.01, 0.05, 0.6)
	dim.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	add_child(dim)
	var panel := PanelContainer.new()
	add_child(panel)
	var box := VBoxContainer.new()
	box.add_theme_constant_override("separation", 3)
	panel.add_child(box)
	var title := PixelUI.label("PAUSE", PixelUI.FONT_BOLD, PixelUI.AMBER)
	title.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	box.add_child(title)
	_button(box, "Weiterspielen", func() -> void: resume_pressed.emit())
	_button(box, "Neues Spiel", func() -> void: new_game_pressed.emit())
	_button(box, "Vollbild (F11)", func() -> void: GameSettings.toggle_fullscreen(get_tree()))
	_integer = _button(box, "", func() -> void:
		GameSettings.set_value("integer_scale", not GameSettings.get_value("integer_scale", false))
		GameSettings.apply_scale_mode(get_tree())
		_refresh())
	if OS.get_name() != "Web":
		_button(box, "Beenden", func() -> void: get_tree().quit())
	_refresh()
	panel.reset_size()
	panel.position = ((Vector2(480, 270) - panel.size) / 2).round()


func _refresh() -> void:
	_integer.text = "Pixelgenau: %s" % ("an" if GameSettings.get_value("integer_scale", false) else "aus")


func _button(box: VBoxContainer, text: String, action: Callable) -> Button:
	var b := Button.new()
	b.text = text
	b.pressed.connect(action)
	box.add_child(b)
	return b
