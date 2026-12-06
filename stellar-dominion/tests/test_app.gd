extends TestCase


func test_parse_args() -> void:
	var args := App.parse_args(PackedStringArray(["--shot=game", "--mission=1", "--long", "x"]))
	check_equal(args.get("shot"), "game", "Wert")
	check_equal(args.get("mission"), "1", "Wert 2")
	check_equal(args.get("long"), true, "Flag")
	check_equal(args.size(), 3, "positionale Argumente ignoriert")


func test_viewport_settings() -> void:
	check_equal(ProjectSettings.get_setting("display/window/size/viewport_width"), 640, "Breite")
	check_equal(ProjectSettings.get_setting("display/window/size/viewport_height"), 360, "Höhe")
	check_equal(ProjectSettings.get_setting("display/window/stretch/mode"), "viewport", "Stretch")
	check_equal(ProjectSettings.get_setting("rendering/renderer/rendering_method"), "gl_compatibility", "Renderer")
