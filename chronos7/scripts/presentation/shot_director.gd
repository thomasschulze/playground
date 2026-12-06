class_name ShotDirector
extends RefCounted
## Screenshot mode (tooling, CI, docs): plays the game through the real Session API into a
## presentable state, waits for lights and particles to settle and saves the frame ×3 as PNG.
##   godot --path . -- --shot=lab --out=/tmp/lab.png
## Shots: title, intro, lab, cockpit, inventory, travel.

var _main: Main


func _init(main: Main) -> void:
	_main = main


func run(shot: String, out: String) -> void:
	var tree := _main.get_tree()
	match shot:
		"title":
			_main.show_title_for_tooling()
		"intro":
			_main.begin_for_tooling(true)
			await _wait(2.6)
		"lab":
			_main.begin_for_tooling(true, false)
			await _wait(0.4)
			Session.look("fenster")
			_main.simulate_pointer(Vector2(352, 120))
		"cockpit":
			await _play_to_cockpit()
			Session.use("ziel-urwald")
			_main.simulate_pointer(Vector2(250, 205))
		"inventory":
			await _play_to_cockpit()
			Session.use("ziel-urwald")
			Session.use("hebel")
			await _wait(4.2)
			Session.use("luke")
			await _wait(0.6)
			Session.use("feuerstein")
			Session.use("farn")
			_main.subtitles.clear()
			await _wait(0.3)
			_main.inventory.open(true)
			_main.carry_for_tooling("feuerstein")
			_main.simulate_pointer(Vector2(68, 16))
		"travel":
			await _play_to_cockpit()
			Session.use("ziel-urwald")
			_main.subtitles.clear()
			var here: Destination = Session.view.machine.location
			var dest: Destination = Session.view.machine.selected
			_main.travel.play(here, dest, 0.42)
		_:
			push_error("Unbekannter Screenshot: %s" % shot)
			tree.quit(2)
			return
	await _wait(1.4)
	await RenderingServer.frame_post_draw
	var img := _main.get_viewport().get_texture().get_image()
	var factor := maxi(1, 1440 / img.get_width())
	img.resize(img.get_width() * factor, img.get_height() * factor, Image.INTERPOLATE_NEAREST)
	var err := img.save_png(out)
	print("Screenshot %s → %s (%dx%d, %s)" % [shot, out, img.get_width(), img.get_height(), error_string(err)])
	tree.quit(0 if err == OK else 1)


func _play_to_cockpit() -> void:
	_main.begin_for_tooling(true, false)
	await _wait(0.3)
	Session.use("werkzeugkiste")
	Session.use_item_on("sicherung", "sicherungskasten")
	Session.use("maschine")
	await _wait(0.8)
	_main.subtitles.clear()


func _wait(seconds: float) -> void:
	await _main.get_tree().create_timer(seconds).timeout
