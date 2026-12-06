class_name GameSettings
extends RefCounted
## Player settings stored in user://settings.cfg: sound on/off and pixel-exact (integer) scaling.

const PATH := "user://settings.cfg"


static func _cfg() -> ConfigFile:
	var cfg := ConfigFile.new()
	cfg.load(PATH)
	return cfg


static func get_value(key: String, fallback: Variant) -> Variant:
	return _cfg().get_value("game", key, fallback)


static func set_value(key: String, value: Variant) -> void:
	var cfg := _cfg()
	cfg.set_value("game", key, value)
	cfg.save(PATH)


## Applies the stretch scale mode: fractional fills the screen, integer keeps every pixel the same size.
static func apply_scale_mode(tree: SceneTree) -> void:
	var integer: bool = get_value("integer_scale", false)
	tree.root.content_scale_stretch = Window.CONTENT_SCALE_STRETCH_INTEGER if integer else Window.CONTENT_SCALE_STRETCH_FRACTIONAL


static func toggle_fullscreen(tree: SceneTree) -> void:
	var win := tree.root
	win.mode = Window.MODE_WINDOWED if win.mode == Window.MODE_FULLSCREEN or win.mode == Window.MODE_EXCLUSIVE_FULLSCREEN else Window.MODE_FULLSCREEN
