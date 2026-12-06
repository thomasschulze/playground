class_name ShotDirector
extends Node
## Entwicklungswerkzeug (Gegenstück zu window.__sd.shot): rendert eine Szene deterministisch in eine PNG-Datei.
## `godot --path . --rendering-driver opengl3 -- --shot=game --mission=1 --tick=600 --out=/tmp/s.png`
## Läuft die Sim mit KI für beide Seiten (wie das JS-Gegenstück tools/bake/js_world_shot.mjs) bis zum Tick und
## zeichnet das Spielfeld (496×360) um die Basis des Spielers.

var _args: Dictionary


func _init(args: Dictionary) -> void:
	_args = args


func _ready() -> void:
	match String(_args.get("shot", "")):
		"game":
			await _shot_game()
		"planet":
			await _shot_planet()
		_:
			printerr("Unbekannte Shot-Szene: %s" % _args.get("shot", ""))
	get_tree().quit()


func _shot_game() -> void:
	var mission := int(_args.get("mission", 1))
	var ticks := int(_args.get("tick", 600))
	var sim := Sim.create_world(MissionDefs.mission_by_id(mission), { "difficulty": "normal", "aiForHuman": true })
	var view := WorldView.new()
	view.setup(sim, SpriteBank.new(), PixelFont.new())
	add_child(view)
	for i in ticks:
		sim.step()
		for e in sim.drain_events():
			view.handle_event(e)
		view.advance(1.0 / 60.0)
	var base := sim.base_center(0)
	view.set_view(Rect2(base.x * Const.TILE - 248.0, base.y * Const.TILE - 180.0, 496, 360))
	await get_tree().process_frame
	await get_tree().process_frame
	await RenderingServer.frame_post_draw
	var img := get_viewport().get_texture().get_image()
	img = img.get_region(Rect2i(0, 0, 496, 360))
	var out := String(_args.get("out", "/tmp/shot.png"))
	img.save_png(out)
	print("Shot gespeichert: %s" % out)


## Planeten-Shader gegen die gebackenen JS-Referenzen prüfen: `--shot=planet --biome=desert` (64 px, Drehung 0,7, Seed 13).
## Vergleicht alle RGB-Pixel der Scheibe und gibt den Anteil exakter Treffer aus.
func _shot_planet() -> void:
	var biome := String(_args.get("biome", "desert"))
	var span := PlanetSprite.span_for(64)
	var vp := SubViewport.new()
	vp.size = Vector2i(span, span)
	vp.transparent_bg = true
	vp.render_target_update_mode = SubViewport.UPDATE_ALWAYS
	add_child(vp)
	var planet := PlanetSprite.new()
	planet.position = Vector2(span / 2, span / 2)
	planet.rotation_angle = 0.7
	planet.configure(biome, 64, { "seed": 13 })
	vp.add_child(planet)
	await get_tree().process_frame
	await get_tree().process_frame
	await RenderingServer.frame_post_draw
	var img := vp.get_texture().get_image()
	img.convert(Image.FORMAT_RGBA8)
	var ref := (load("res://tests/golden/planets/%s_64.png" % biome) as Texture2D).get_image()
	ref.convert(Image.FORMAT_RGBA8)
	var total := 0
	var same := 0
	var near := 0
	for y in span:
		for x in span:
			var r := ref.get_pixel(x, y)
			if r.a < 0.99:
				continue
			total += 1
			var g := img.get_pixel(x, y)
			if g.is_equal_approx(r):
				same += 1
			elif absf(g.r - r.r) < 0.1 and absf(g.g - r.g) < 0.1 and absf(g.b - r.b) < 0.1:
				near += 1
	print("Planet %s: %d/%d exakt, %d nahe (%.2f %% exakt)" % [biome, same, total, near, 100.0 * same / maxf(1.0, total)])
	img.save_png(String(_args.get("out", "/tmp/planet_%s.png" % biome)))
