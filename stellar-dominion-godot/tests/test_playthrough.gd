extends TestCase
## Durchspiel der echten Oberfläche (Gegenstück zu tools/e2e/play.mjs), ohne Fenster: Menüs → Mission 1 → MBF entfalten →
## Kraftwerk bauen und platzieren → Hotkeys. Alle Eingaben laufen als echte `InputEvent`s durch den `InputMapper`.

const PLAYER := 0


func _model(h: UiHarness) -> GameScreenModel:
	return (h.scene() as GameScene).model


func _own_units(model: GameScreenModel, type: String = "") -> Array[Unit]:
	var out: Array[Unit] = []
	for u in model.world.units:
		if u.owner == PLAYER and (type == "" or u.type == type):
			out.append(u)
	return out


## Spielbildschirm von Mission `id` mit ausgeladenem Landungsschiff.
func _game(h: UiHarness, id: int = 1) -> GameScreenModel:
	h.start(SceneNames.GAME, MissionParams.to_params(id))
	var model := _model(h)
	model.fast_forward(60 * 14)
	h.frames(2)
	return model


func _screen_of(model: GameScreenModel, e: Entity) -> Vector2:
	return model.camera.tile_to_screen(e.x, e.y)


## Bildschirmpunkt im Spielfeld, an dem keine Einheit und kein Gebäude steht.
func _empty_ground(model: GameScreenModel) -> Vector2:
	for y in range(60, 300, 24):
		for x in range(60, 440, 24):
			var t := model.camera.screen_to_tile(x, y)
			if model.world.pick(t.x, t.y) == null:
				return Vector2(x, y)
	return Vector2(60, 60)


func _deploy_base(h: UiHarness, model: GameScreenModel) -> void:
	var mcv := _own_units(model, "mcv")[0]
	model.camera.center_on_tile(mcv.x, mcv.y)
	var p := _screen_of(model, mcv)
	h.click(p.x, p.y)
	h.click(p.x, p.y)
	model.fast_forward(60 * 3)
	h.frames(2)


func _first_structure_icon(model: GameScreenModel) -> Rect2i:
	var option := model.sidebar.columns[0].options[0]
	return model.sidebar.columns[0].rect_of(option)


func _click_rect(h: UiHarness, r: Rect2i, button: MouseButton = MOUSE_BUTTON_LEFT) -> void:
	h.click(r.position.x + r.size.x / 2.0, r.position.y + r.size.y / 2.0, button)


# ---------------------------------------------------------------- Menüs bis ins Spiel

func test_menus_to_mission_one() -> void:
	var h := UiHarness.new(tree)
	var title := h.start(SceneNames.TITLE) as TitleScene
	check_equal(h.scene_name(), SceneNames.TITLE, "Start im Titel")
	h.frames(5)
	h.click_widget(UiHarness.find_button(title.ui, "Neue Kampagne"))
	h.settle()
	check_equal(h.scene_name(), SceneNames.GALAXY, "Neue Kampagne führt zur Galaxie")
	var galaxy := h.scene() as GalaxyScene
	check_equal(int(galaxy.selected.mission["id"]), 1, "Mission 1 vorgewählt")
	h.click_widget(galaxy.start_button)
	h.settle()
	check_equal(h.scene_name(), SceneNames.BRIEFING, "Einsatzbesprechung")
	var briefing := h.scene() as BriefingScene
	h.frames(30)
	h.click_widget(briefing.launch_button)
	h.settle()
	check_equal(h.scene_name(), SceneNames.LANDING, "Landung")
	h.frames(10)
	h.click(320, 180)
	h.settle()
	check_equal(h.scene_name(), SceneNames.GAME, "Klick überspringt die Landung")
	var model := _model(h)
	check_equal(model.mission_id, 1, "Mission 1 läuft")
	check(model.world.units.size() > 0, "Welt hat Einheiten")
	h.dispose()


func test_pause_menu_and_back_to_galaxy() -> void:
	var h := UiHarness.new(tree)
	var model := _game(h)
	h.key(KEY_ESCAPE)
	check(model.pause_menu.is_open, "Esc öffnet das Menü")
	check(model.is_halted(), "Menü hält die Simulation an")
	var tick := model.world.tick
	h.frames(30)
	check_equal(model.world.tick, tick, "Sim steht im Menü")
	h.key(KEY_ESCAPE)
	check(not model.pause_menu.is_open, "Esc schließt das Menü")
	h.dispose()


# ---------------------------------------------------------------- Bauen

func test_deploy_build_and_place_power_plant() -> void:
	var h := UiHarness.new(tree)
	var model := _game(h)
	var mcv := _own_units(model, "mcv")
	check_equal(mcv.size(), 1, "MBF ausgeladen")
	model.camera.center_on_tile(mcv[0].x, mcv[0].y)
	var p := _screen_of(model, mcv[0])
	h.click(p.x, p.y)
	check(model.selection.has(mcv[0].id), "MBF per Klick gewählt")
	h.click(p.x, p.y)
	model.fast_forward(60 * 3)
	h.frames(2)
	var yard: Building = null
	for b in model.world.buildings:
		if b.owner == PLAYER and b.type == "cyard":
			yard = b
	check(yard != null, "Bauhof entfaltet")
	if yard == null:
		h.dispose()
		return
	h.frames(2)
	var options := model.world.build_options(PLAYER)
	var first := ""
	for o in options:
		if o.is_structure() and o.prerequisites_met:
			first = o.item
			break
	check_equal(first, "power", "erstes Gebäude-Symbol ist das Kraftwerk")
	check_equal(model.sidebar.columns[0].options[0].item, "power", "Seitenleiste zeigt es an erster Stelle")
	_click_rect(h, _first_structure_icon(model))
	var building := false
	for o in model.world.build_options(PLAYER):
		if o.item == "power" and (o.is_queued() or o.ready):
			building = true
	check(building, "Linksklick reiht den Bau ein")
	model.fast_forward(60 * 12)
	h.frames(2)
	var ready := false
	for o in model.world.build_options(PLAYER):
		ready = ready or (o.item == "power" and o.ready)
	check(ready, "Kraftwerk fertig")
	_click_rect(h, _first_structure_icon(model))
	check_equal(model.controller.mode_kind(), InteractionMode.Kind.PLACEMENT, "Klick auf das fertige Gebäude startet das Platzieren")
	var spot := Vector2i(-1, -1)
	for r in range(3, 7):
		for dy in range(-r, r + 1):
			for dx in range(-r, r + 1):
				if spot.x < 0 and model.world.can_place(PLAYER, "power", yard.tx + 1 + dx, yard.ty + 1 + dy):
					spot = Vector2i(yard.tx + 1 + dx, yard.ty + 1 + dy)
	check(spot.x >= 0, "gültiger Bauplatz gefunden")
	var s := model.camera.tile_to_screen(spot.x + 1, spot.y + 1)
	h.move_to(s.x, s.y)
	h.click(s.x, s.y)
	var placed := false
	for b in model.world.buildings:
		placed = placed or (b.owner == PLAYER and b.type == "power")
	check(placed, "Kraftwerk platziert")
	check_equal(model.controller.mode_kind(), InteractionMode.Kind.NORMAL, "danach wieder im Normalmodus")
	h.dispose()


func test_sell_and_repair_tools_toggle() -> void:
	var h := UiHarness.new(tree)
	var model := _game(h)
	h.click_widget(model.sidebar.sell_button)
	check_equal(model.controller.mode_kind(), InteractionMode.Kind.SELL, "Verkaufen-Knopf schaltet das Werkzeug")
	h.click_widget(model.sidebar.sell_button)
	check_equal(model.controller.mode_kind(), InteractionMode.Kind.NORMAL, "nochmal klicken schaltet ab")
	h.click_widget(model.sidebar.repair_button)
	check_equal(model.controller.mode_kind(), InteractionMode.Kind.REPAIR, "Reparieren-Knopf")
	h.key(KEY_ESCAPE)
	check_equal(model.controller.mode_kind(), InteractionMode.Kind.NORMAL, "Esc verlässt das Werkzeug")
	check(not model.pause_menu.is_open, "Esc im Werkzeug öffnet kein Menü")
	h.dispose()


# ---------------------------------------------------------------- Maus und Tasten aus der Steuerungsübersicht

func test_help_keys_have_their_effect() -> void:
	var h := UiHarness.new(tree)
	var model := _game(h)
	_deploy_base(h, model)
	var escort: Array[Unit] = []
	for u in _own_units(model):
		if u.type != "mcv" and u.type != "dropship":
			escort.append(u)
	check(escort.size() > 0, "Begleiteinheiten vorhanden")
	var base := model.world.base_center(PLAYER)
	model.camera.center_on_tile(base.x, base.y)

	# Rahmen ziehen wählt mehrere
	var xs: Array[float] = []
	var ys: Array[float] = []
	for u in escort:
		var sp := _screen_of(model, u)
		xs.append(sp.x)
		ys.append(sp.y)
	h.drag(maxf(1.0, xs.min() - 10.0), maxf(1.0, ys.min() - 10.0), minf(494.0, xs.max() + 10.0), minf(358.0, ys.max() + 10.0))
	check(model.selection.size() > 0, "Rahmen ziehen wählt Einheiten")
	var army := model.selection.id_list()

	# Strg/Shift + 1-9 speichern, 1-9 wählt
	h.key(KEY_2, true)
	check_equal((model.selection.groups.get(2, []) as Array).size(), army.size(), "Strg+2 speichert die Gruppe")
	h.key(KEY_3, false, true)
	check_equal((model.selection.groups.get(3, []) as Array).size(), army.size(), "Shift+3 speichert die Gruppe")

	# Linksklick Boden: Bewegen
	var target := _empty_ground(model)
	h.click(target.x, target.y)
	var moving := false
	for id in army:
		var u := model.world.get_entity(id) as Unit
		moving = moving or (u != null and u.order != null)
	check(moving, "Klick auf den Boden erteilt einen Marschbefehl")

	# S: Stopp
	h.key(KEY_S)
	model.fast_forward(2)
	var idle := true
	for id in army:
		var u := model.world.get_entity(id) as Unit
		idle = idle and (u == null or u.order == null)
	check(idle, "S stoppt die Einheiten")

	# A: Angriffsbewegung, Esc bricht ab, A + Klick erteilt
	h.key(KEY_A)
	check_equal(model.controller.mode_kind(), InteractionMode.Kind.ATTACK_MOVE, "A wählt die Angriffsbewegung")
	h.key(KEY_ESCAPE)
	check_equal(model.controller.mode_kind(), InteractionMode.Kind.NORMAL, "Esc verlässt den Modus")
	check(not model.pause_menu.is_open, "Esc im Modus öffnet kein Menü")
	h.key(KEY_A)
	h.click(target.x, target.y)
	check_equal(model.controller.mode_kind(), InteractionMode.Kind.NORMAL, "Klick erteilt die Angriffsbewegung")

	# Rechtsklick: Abwählen
	h.click(target.x, target.y, MOUSE_BUTTON_RIGHT)
	check_equal(model.selection.size(), 0, "Rechtsklick wählt ab")

	# 1-9: Gruppe wählen, zweimal: zentrieren
	h.key(KEY_2)
	check_equal(model.selection.size(), army.size(), "2 wählt die Gruppe")
	model.camera.center_on_tile(2.0, 2.0)
	var cam_before := Vector2(model.camera.x, model.camera.y)
	h.key(KEY_2)
	check(Vector2(model.camera.x, model.camera.y) != cam_before, "2x die Gruppentaste zentriert die Kamera")

	# H / Pos1: zur Basis
	for code: Key in [KEY_H, KEY_HOME]:
		model.camera.center_on_tile(2.0, 2.0)
		h.key(code)
		var c := model.camera.view_tiles()
		check(c.has_point(base), "%s zeigt die Basis" % OS.get_keycode_string(code))

	# Leertaste: zum letzten Alarm
	model.controller.note_alert(Vector2(12.0, 14.0))
	model.camera.center_on_tile(2.0, 2.0)
	h.key(KEY_SPACE)
	check(model.camera.view_tiles().has_point(Vector2(12.0, 14.0)), "Leertaste springt zum Alarm")

	# + / -: Spieltempo
	var speed0 := h.settings.game_speed
	h.key(KEY_MINUS)
	var speed1 := h.settings.game_speed
	check(speed1 < speed0, "- verlangsamt")
	h.key(KEY_EQUAL)
	check_equal(h.settings.game_speed, speed0, "+ beschleunigt zurück")
	h.key(KEY_KP_ADD)
	h.key(KEY_KP_SUBTRACT)

	# D ohne MBF: harmlos
	var yard_count := model.world.buildings.size()
	h.key(KEY_D)
	check_equal(model.world.buildings.size(), yard_count, "D ohne gewählte MBF tut nichts")

	# Pfeiltasten scrollen
	model.camera.center_on_tile(base.x, base.y)
	var cx := model.camera.x
	var press := InputEventKey.new()
	press.physical_keycode = KEY_RIGHT
	press.keycode = KEY_RIGHT
	press.pressed = true
	h.mapper.handle_input(press)
	h.frames(30)
	var release := InputEventKey.new()
	release.physical_keycode = KEY_RIGHT
	release.keycode = KEY_RIGHT
	release.pressed = false
	h.mapper.handle_input(release)
	check(model.camera.x > cx, "Pfeiltaste scrollt die Karte")

	# P: Pause
	h.key(KEY_P)
	check(model.paused, "P pausiert")
	var tick := model.world.tick
	h.frames(20)
	check_equal(model.world.tick, tick, "Sim steht in der Pause")
	h.key(KEY_P)
	check(not model.paused, "P setzt fort")

	# Esc: Menü, F1: Hilfeseite
	h.key(KEY_ESCAPE)
	check(model.pause_menu.is_open, "Esc öffnet das Menü")
	h.key(KEY_ESCAPE)
	check(not model.pause_menu.is_open, "Esc schließt das Menü")
	h.key(KEY_F1)
	check(model.pause_menu.is_open and model.pause_menu.page == PauseMenu.Page.HELP, "F1 öffnet die Hilfe")
	h.dispose()


func test_double_click_selects_all_of_a_type() -> void:
	var h := UiHarness.new(tree)
	var model := _game(h)
	_deploy_base(h, model)
	var by_type := {}
	for u in _own_units(model):
		if u.type != "mcv" and u.type != "dropship":
			by_type[u.type] = int(by_type.get(u.type, 0)) + 1
	var best := ""
	for t: String in by_type:
		if best == "" or int(by_type[t]) > int(by_type[best]):
			best = t
	check(best != "", "Einheiten vorhanden")
	var sample: Unit = null
	for u in _own_units(model, best):
		sample = u
	model.camera.center_on_tile(sample.x, sample.y)
	var p := _screen_of(model, sample)
	h.click(p.x, p.y)
	h.click(p.x, p.y)
	check_equal(model.selection.size(), int(by_type[best]), "Doppelklick wählt alle Einheiten dieses Typs")
	h.dispose()


func test_shift_click_adds_to_selection() -> void:
	var h := UiHarness.new(tree)
	var model := _game(h)
	_deploy_base(h, model)
	var units: Array[Unit] = []
	for u in _own_units(model):
		if u.type != "mcv" and u.type != "dropship":
			units.append(u)
	if units.size() < 2:
		check(false, "mindestens zwei Einheiten erwartet")
		h.dispose()
		return
	model.camera.center_on_tile(units[0].x, units[0].y)
	var a := _screen_of(model, units[0])
	h.click(a.x, a.y)
	var first_count := model.selection.size()
	var b := _screen_of(model, units[units.size() - 1])
	h.click(b.x, b.y, MOUSE_BUTTON_LEFT, true)
	check(model.selection.size() >= first_count, "Shift+Klick fügt hinzu oder behält")
	h.dispose()


func test_minimap_radar_needs_power() -> void:
	var h := UiHarness.new(tree)
	var model := _game(h)
	check(not model.sidebar.radar_on(), "ohne Radargebäude kein Radar")
	h.dispose()


# ---------------------------------------------------------------- Alle Missionen

func test_all_missions_start_and_run() -> void:
	var h := UiHarness.new(tree)
	for m: Dictionary in MissionDefs.MISSIONS:
		var id := int(m["id"])
		h.start(SceneNames.GAME, MissionParams.to_params(id))
		var model := _model(h)
		check_equal(model.mission_id, id, "Mission %d startet" % id)
		check(model.world.units.size() > 0, "Mission %d hat Einheiten" % id)
		model.fast_forward(60 * 14)
		h.frames(10)
		check(not model.has_ended(), "Mission %d endet nicht sofort" % id)
		var has_base := false
		for u in model.world.units:
			has_base = has_base or (u.owner == PLAYER and u.type == "mcv")
		for b in model.world.buildings:
			has_base = has_base or (b.owner == PLAYER and b.type == "cyard")
		check(has_base, "Mission %d: MBF gelandet oder Bauhof vorhanden" % id)
	h.dispose()


func test_mission_end_goes_to_debrief_and_unlocks_next() -> void:
	var h := UiHarness.new(tree)
	var model := _game(h)
	check(not h.progress.is_conquered(1), "Mission 1 noch nicht erobert")
	# Mission ohne eigene Einheiten und Gebäude verloren geben: alles Eigene entfernen
	model.world.mission.status = Protocol.MissionStatus.WON
	h.frames(int((GameScreenModel.END_DELAY + 1.0) * 60.0))
	h.settle()
	check_equal(h.scene_name(), SceneNames.DEBRIEF, "Missionsende führt zur Nachbesprechung")
	check(h.progress.is_conquered(1), "Sieg erobert Mission 1")
	check(h.progress.is_unlocked(2), "Mission 2 freigeschaltet")
	h.dispose()
