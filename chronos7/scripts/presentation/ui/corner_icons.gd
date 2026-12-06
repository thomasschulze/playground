class_name CornerIcons
extends HBoxContainer
## Small icon buttons in the top-right corner: inventory bag, hotspot reveal, sound, menu.
## Large enough for touch, unobtrusive with a mouse.

signal bag_pressed
signal hotspots_pressed
signal sound_pressed
signal menu_pressed

var _sound: TextureButton


func _ready() -> void:
	add_theme_constant_override("separation", 1)
	position = Vector2(480 - 4 * 19 - 3, 3)
	_add("icon_bag", "Inventar (I)", bag_pressed)
	_add("icon_hotspots", "Hotspots zeigen (H)", hotspots_pressed)
	_sound = _add("icon_sound_on", "Ton an/aus", sound_pressed)
	_add("icon_menu", "Menü (Esc)", menu_pressed)


func set_sound(on: bool) -> void:
	_sound.texture_normal = load("res://assets/ui/%s.png" % ("icon_sound_on" if on else "icon_sound_off"))


func _add(icon: String, tip: String, sig: Signal) -> TextureButton:
	var b := TextureButton.new()
	b.texture_normal = load("res://assets/ui/%s.png" % icon)
	b.texture_filter = CanvasItem.TEXTURE_FILTER_NEAREST
	b.tooltip_text = tip
	b.modulate = Color(1, 1, 1, 0.7)
	b.mouse_entered.connect(func() -> void: b.modulate = Color.WHITE)
	b.mouse_exited.connect(func() -> void: b.modulate = Color(1, 1, 1, 0.7))
	b.pressed.connect(func() -> void: sig.emit())
	add_child(b)
	return b
