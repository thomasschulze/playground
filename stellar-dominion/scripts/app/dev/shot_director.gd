class_name ShotDirector
extends Node
## Entwicklungswerkzeug (Gegenstück zu window.__sd.shot): rendert deterministisch in eine PNG-Datei.
## `--shot=game --mission=1 --tick=600 --out=/tmp/s.png`: Die Sim läuft mit KI für beide Seiten (wie das JS-Gegenstück
## tools/bake/js_world_shot.mjs) bis zum Tick; gezeichnet wird nur das Spielfeld (496×360) um die Basis des Spielers.
## `--shot=scene --scene=<name> [--mission=N] [--time=Sekunden] [--steps=ff:840,deploy,build:power,ff:240] --out=…`:
## Eine komplette Oberflächenszene (640×360), `--time` Sekunden in 1/60-Schritten vorgerückt. Schritte (nur Spiel):
## `ff:N` Ticks vorspulen, `deploy` MBF entfalten, `build:<item>` Bau einreihen, `select:<typ>` eigene Einheiten dieses Typs wählen,
## `place:<item>` das fertige Gebäude per Klick auf sein Seitenleisten-Icon zum Platzieren aufnehmen, `pointer:<x>:<y>` Zeiger
## setzen (Platzierungsvorschau, Tooltip), `pause` Pausenmenü öffnen, `halt` Pause (P) umschalten.
## Aufruf: `godot --path . --rendering-driver opengl3 -- --shot=…`
##
## Entwicklungswerkzeug: Der Ordner `scripts/app/dev` ist per `exclude_filter` aus allen Exporten ausgeschlossen (`export_presets.cfg`);
## `Boot` lädt diese Datei nur dynamisch, wenn sie existiert. Darum darf es auch Testdaten (`res://tests/golden`) lesen, und
## kein anderes Skript darf `ShotDirector` direkt benennen.

var _args: Dictionary


func _init(args: Dictionary) -> void:
	_args = args


func _ready() -> void:
	match String(_args.get("shot", "")):
		"game":
			await _shot_game()
		"planet":
			await _shot_planet()
		"scene":
			await _shot_scene()
		_:
			printerr("Unbekannte Shot-Szene: %s" % _args.get("shot", ""))
	get_tree().quit()


## Erfundene Beispieldaten für die Nachbesprechung (`--scene=debrief`, `--lost` für Niederlage).
static func demo_debrief_params(args: Dictionary) -> Dictionary:
	var stats := PlayerStats.new()
	stats.units_built = 24
	stats.units_lost = 6
	stats.units_killed = 31
	stats.buildings_built = 12
	stats.buildings_lost = 1
	stats.buildings_killed = 7
	stats.harvested = 12400.0
	return DebriefParams.new(int(args.get("mission", 1)), not args.has("lost"), stats, 2, 754.0, "").to_dict()


func _shot_game() -> void:
	var mission := int(_args.get("mission", 1))
	var ticks := int(_args.get("tick", 600))
	var sim := Sim.create_world(MissionDefs.mission_by_id(mission), { "difficulty": "normal", "aiForHuman": true })
	var view := WorldView.create(sim, SpriteBank.new(), PixelFont.new())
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
	var planet := PlanetSprite.create(biome, 64, PlanetOptions.for_mission(1))
	planet.position = Vector2(span / 2, span / 2)
	planet.rotation_angle = 0.7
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


## Komplette Oberflächenszene als Bild (siehe Kopfkommentar).
func _shot_scene() -> void:
	App.set_process(false)
	var scene_name := SceneFactory.resolve(String(_args.get("scene", SceneNames.TITLE)))
	if scene_name == &"":
		printerr("Unbekannte Szene: %s (erlaubt: %s)" % [_args.get("scene"), ", ".join(SceneFactory.scene_names())])
		return
	var params := demo_debrief_params(_args) if scene_name == SceneNames.DEBRIEF else App.scene_params(_args, scene_name)
	App.start(scene_name, params, true)
	var scene := App.scenes.current
	if scene == null:
		printerr("Szene nicht startbar: %s" % scene_name)
		return
	if scene is GameScene:
		_run_game_steps((scene as GameScene).model, String(_args.get("steps", "")))
	var frames := int(float(_args.get("time", 1.0)) * 60.0)
	for i in frames:
		App.scenes.update(1.0 / 60.0)
	await get_tree().process_frame
	await get_tree().process_frame
	await RenderingServer.frame_post_draw
	var out := String(_args.get("out", "/tmp/scene_%s.png" % scene_name))
	get_viewport().get_texture().get_image().save_png(out)
	print("Shot gespeichert: %s" % out)


## Spielschritte aus `--steps` auf das Modell anwenden.
func _run_game_steps(model: GameScreenModel, steps: String) -> void:
	for step in steps.split(",", false):
		var parts := step.split(":")
		match parts[0]:
			"ff":
				model.fast_forward(int(parts[1]))
			"deploy":
				for u in model.world.units:
					if u.type == "mcv" and u.owner == GameScreenModel.PLAYER:
						model.session.issue(Commands.deploy(u.id))
						break
			"build":
				model.session.issue(Commands.build(parts[1]))
			"select":
				var ids: Array[int] = []
				for u in model.world.units:
					if u.type == parts[1] and u.owner == GameScreenModel.PLAYER:
						ids.append(u.id)
				model.selection.set_ids(ids)
			"pointer":
				_move_pointer(model, Vector2(float(parts[1]), float(parts[2])))
			"place":
				_click_option(model, parts[1])
			"pause":
				model.open_menu()
			"halt":
				model.toggle_pause()
			_:
				printerr("Unbekannter Schritt: %s" % step)


## Zeiger auf eine Bildschirmposition setzen (Eingabezustand und Bewegungsereignis wie vom Eingabeübersetzer).
func _move_pointer(model: GameScreenModel, pos: Vector2) -> void:
	model.update(0.0) # Optionen der Seitenleiste auffrischen
	App.services.ports.input.move_to(pos, InputState.PointerType.MOUSE)
	model.pre_handle(UiInputEvent.pointer(UiInputEvent.Kind.POINTER_MOVE, pos.x, pos.y))


## Linksklick auf das Seitenleisten-Icon einer Bauoption (Bauen bzw. Platzierung beginnen).
func _click_option(model: GameScreenModel, item: String) -> void:
	model.update(0.0)
	for col in model.sidebar.columns:
		for o in col.options:
			if o.item == item:
				var center := Vector2(col.rect_of(o).get_center())
				_move_pointer(model, center)
				model.pre_handle(UiInputEvent.pointer(UiInputEvent.Kind.POINTER_DOWN, center.x, center.y))
				return
	printerr("Keine Bauoption: %s" % item)
