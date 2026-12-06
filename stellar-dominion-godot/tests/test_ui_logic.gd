extends TestCase
## Reine UI-Logik ohne Zeichnen: Kamera, Auswahl, Nachrichtenprotokoll, Kuchen-Geometrie, Baukolonne, Sitzung, Bewertung.


func test_layout_constants() -> void:
	check_equal(Layout.SCREEN_W, 640, "Breite")
	check_equal(Layout.SCREEN_H, 360, "Höhe")
	check_equal(Layout.VIEW_W, 496, "Spielfeld")
	check_equal(Layout.SIDEBAR_W, 144, "Seitenleiste")
	check_equal(Layout.SIDEBAR_X + Layout.SIDEBAR_W, Layout.SCREEN_W, "füllt den Schirm")
	var col := Layout.grid_column(Layout.Column.UNITS)
	check_equal(col.bounds.position.x, Layout.GRID_X + Layout.GRID_COL_W + Layout.GRID_GAP, "zweite Spalte")
	check_equal(col.rows, Layout.GRID_ROWS, "Zeilen")
	check_equal(col.row_origin(2), Vector2i(col.bounds.position.x, Layout.GRID_Y + 2 * Layout.GRID_ROW_H), "Ursprung der dritten Zeile")


func test_camera_conversions() -> void:
	var cam := Camera.new(64, 64, Layout.VIEW_W, Layout.VIEW_H)
	cam.center_on_tile(32.0, 32.0)
	check_equal(cam.x, 32.0 * 24.0 - 248.0, "zentriert x")
	check_equal(cam.y, 32.0 * 24.0 - 180.0, "zentriert y")
	var t := cam.screen_to_tile(248.0, 180.0)
	check(absf(t.x - 32.0) < 0.001 and absf(t.y - 32.0) < 0.001, "Bildmitte ist Kartenmitte")
	var s := cam.tile_to_screen(t.x, t.y)
	check(absf(s.x - 248.0) < 0.001 and absf(s.y - 180.0) < 0.001, "Rückrechnung")
	check_equal(cam.view_pixels(), Rect2i(int(cam.x), int(cam.y), 496, 360), "Rechteck in Pixeln")
	var vt := cam.view_tiles()
	check(absf(vt.position.x - cam.x / 24.0) < 0.0001 and absf(vt.size.x - 496.0 / 24.0) < 0.0001, "Rechteck in Tiles")
	check(cam.contains_screen(0, 0) and cam.contains_screen(495, 359), "innerhalb")
	check(not cam.contains_screen(496, 10) and not cam.contains_screen(-1, 0) and not cam.contains_screen(0, 360), "außerhalb")
	cam.center_on_tile(0.0, 0.0)
	check(cam.x == 0.0 and cam.y == 0.0, "an den Rand geklemmt")
	cam.scroll_by(-10.0, -10.0)
	check(cam.x == 0.0 and cam.y == 0.0, "scrollen klemmt")
	cam.scroll_by(1e9, 1e9)
	check_equal(cam.x, 64.0 * 24.0 - 496.0, "rechts geklemmt")


func test_camera_rounds_like_js() -> void:
	var cam := Camera.new(64, 64, Layout.VIEW_W, Layout.VIEW_H)
	cam.x = 10.5
	cam.y = 10.4
	check_equal(cam.view_pixels().position, Vector2i(11, 10), "Math.round: .5 nach oben")
	check_equal(cam.screen_to_tile(0.0, 0.0), Vector2(11.0 / 24.0, 10.0 / 24.0), "gerundeter Versatz")


func test_camera_uses_the_shared_altitude_and_rounding() -> void:
	var cam := Camera.new(64, 64, Layout.VIEW_W, Layout.VIEW_H)
	check_equal(Const.ALTITUDE_DRAW_FACTOR, 0.5, "Höhenfaktor")
	check_equal(GfxMath.altitude_px(1.0), 12.0, "z=1 → 12 px höher (Höhenfaktor in GfxMath)")
	check_equal(cam.tile_to_screen(10.0, 10.0), Vector2(240.0, 240.0), "Kamera bei 0: Tile → Bildschirmpixel")
	check_equal(cam.screen_to_tile(240.0, 240.0), Vector2(10.0, 10.0), "und zurück")


func test_selection_basics() -> void:
	var r := UiTestRig.new()
	var a := r.world.add_unit("tank", 0, 4.5, 4.5)
	var e := r.world.add_unit("tank", 1, 8.5, 8.5)
	var b := r.world.add_building("power", 0, 12, 12, true)
	r.selection.set_ids([a.id, e.id, b.id, 9999])
	check_equal(r.selection.live_entities().size(), 3, "tote Id verschwindet")
	check_equal(r.selection.size(), 3, "auch aus der Menge")
	check_equal(r.selection.own_units().size(), 1, "nur eigene Einheiten befehlbar")
	check(r.selection.building() == null, "mehrere: kein Einzelgebäude")
	r.selection.set_ids([b.id])
	check(r.selection.building() == b, "einzelnes Gebäude")
	r.selection.toggle(a.id)
	check(r.selection.has(a.id), "toggle fügt hinzu")
	r.selection.toggle(a.id)
	check(not r.selection.has(a.id), "toggle entfernt")
	r.selection.set_ids([e.id])
	check_equal(r.selection.assign_group(1), 0, "Fremde bilden keine Gruppe")


func test_message_log() -> void:
	var log := MessageLog.new(func(text: String, _w: int) -> PackedStringArray: return PackedStringArray([text.substr(0, 5), text.substr(5)]))
	log.add("Hallo Welt", Protocol.MessageKind.HINT)
	check_equal(log.messages.size(), 1, "eine Nachricht")
	check_equal(log.messages[0].lines, PackedStringArray(["Hallo", " Welt"]), "Umbruch über Callback")
	check_equal(log.messages[0].time_left, 16.0, "Lebensdauer Hinweis")
	log.add("Hallo Welt", Protocol.MessageKind.HINT)
	check_equal(log.messages.size(), 1, "gleicher Text in 3 s wird zusammengeführt")
	log.update(4.0)
	log.add("Hallo Welt", Protocol.MessageKind.HINT)
	check_equal(log.messages.size(), 1, "nach 3 s ersetzt")
	check_equal(log.messages[0].time_left, 16.0, "neu gestartet")
	log.add("Zweiter Hinweis", Protocol.MessageKind.HINT)
	check_equal(log.messages[0].time_left, 1.5, "neuer Hinweis löst den alten ab")
	log.update(2.0)
	check_equal(log.messages.size(), 1, "abgelaufene verschwinden")
	for i in 8:
		log.add("Warnung %d" % i, Protocol.MessageKind.WARNING)
	check_equal(log.messages.size(), MessageLog.MAX_MESSAGES, "höchstens 5")
	check_equal(log.messages[-1].text, "Warnung 7", "neueste zuletzt")
	var half := MessageEntry.new("a", Protocol.MessageKind.INFO, 0.5, PackedStringArray(["a"]))
	var full := MessageEntry.new("a", Protocol.MessageKind.INFO, 5.0, PackedStringArray(["a"]))
	check(half.alpha() == 0.5 and full.alpha() == 1.0, "Ausblenden in Stufen")
	check_equal(MessageLog.style_of(Protocol.MessageKind.VOICE)["life"], 6.0, "Stil Ansage")
	check_equal(MessageLog.style_of(&"unknown")["life"], 6.0, "unbekannt wie info")


func test_message_log_subtitles() -> void:
	var log := MessageLog.new()
	log.add_subtitle("leise", 0)
	check_equal(log.messages.size(), 0, "Priorität 0 kein Untertitel")
	log.add_subtitle("Basis wird angegriffen", 1)
	check_equal(log.messages.size(), 1, "Priorität 1 erscheint")
	check_equal(log.messages[0].kind, Protocol.MessageKind.VOICE, "Art voice")
	check_equal(log.messages[0].lines, PackedStringArray(["Basis wird angegriffen"]), "ohne Umbruch eine Zeile")


func test_pie_mask_geometry() -> void:
	var pie := PieMask.new(62.0, 62.0)
	check_equal(PieMask.step_of(-1.0), 0, "Untergrenze")
	check_equal(PieMask.step_of(2.0), PieMask.STEPS, "Obergrenze")
	check_equal(PieMask.step_of(0.5), 24, "Hälfte")
	var full := pie.polygon(0.0)
	check_equal(full.size(), 4, "Stufe 0: ganzes Rechteck")
	check_equal(_area(full), 62.0 * 62.0, "Fläche voll")
	check(pie.polygon(1.0).is_empty(), "fertig: leer")
	# 25 % fertig: Rest ist Dreiviertelfläche
	check(absf(_area(pie.polygon(0.25)) - 0.75 * 62.0 * 62.0) < 0.01, "Viertel fertig → 3/4 offen")
	# 50 % fertig: untere Hälfte
	check(absf(_area(pie.polygon(0.5)) - 0.5 * 62.0 * 62.0) < 0.01, "Hälfte fertig → 1/2 offen")
	check(absf(_area(pie.polygon(0.75)) - 0.25 * 62.0 * 62.0) < 0.01, "Dreiviertel fertig → 1/4 offen")
	var prev := INF
	for k in range(0, PieMask.STEPS + 1):
		var a := _area(pie.polygon(float(k) / PieMask.STEPS))
		check(a <= prev + 0.001, "Fläche schrumpft monoton (Stufe %d)" % k)
		prev = a
	for p in pie.polygon(0.3):
		check(p.x >= -0.001 and p.x <= 62.001 and p.y >= -0.001 and p.y <= 62.001, "Punkt im Rechteck")
	check(Geometry2D.triangulate_polygon(pie.polygon(0.3)).size() >= 3, "für draw_polygon triangulierbar")
	check_equal(pie.polygon(0.3), pie.polygon(0.3), "gecacht")
	# Nicht-quadratisch
	var wide := PieMask.new(80.0, 40.0)
	for k in [0.1, 0.4, 0.6, 0.9]:
		check(Geometry2D.triangulate_polygon(wide.polygon(k)).size() >= 3, "triangulierbar %.1f" % k)


func _area(poly: PackedVector2Array) -> float:
	var a := 0.0
	for i in poly.size():
		var p := poly[i]
		var q := poly[(i + 1) % poly.size()]
		a += p.x * q.y - q.x * p.y
	return absf(a) / 2.0


func _columns_world() -> UiTestRig:
	var r := UiTestRig.new(40)
	r.world.add_building("cyard", 0, 4, 4, true)
	r.world.add_building("power", 0, 8, 4, true)
	return r


func test_build_column_options_and_scroll() -> void:
	var r := _columns_world()
	var cols := BuildColumn.create_default_columns()
	var opts := r.api.build_options(0)
	for c in cols:
		c.set_options(opts)
	check(cols[0].options.size() > 0 and cols[1].options.size() > 0, "beide Spalten gefüllt")
	for o in cols[0].options:
		check(o.is_structure(), "Gebäudespalte")
	for o in cols[1].options:
		check(not o.is_structure(), "Einheitenspalte")
	var seen_locked := false
	for o in cols[0].options:
		if not o.prerequisites_met:
			seen_locked = true
		else:
			check(not seen_locked, "verfügbare Einträge zuerst")
	# Scrollen
	var col := cols[0]
	check_equal(col.offset, 0, "Start")
	check(not col.scroll(-1), "oben: nichts")
	check_equal(col.max_offset(), maxi(0, col.options.size() - Layout.GRID_ROWS), "max_offset")
	if col.max_offset() > 0:
		check(col.scroll(1), "scrollt nach unten")
		check_equal(col.offset, 1, "Offset")
		check(not col.scroll(100) or col.offset == col.max_offset(), "klemmt")
	# Treffer
	col.offset = 0
	var cx := float(col.rect.bounds.position.x)
	var cy := float(col.rect.bounds.position.y)
	var x := cx + 5.0
	var y := cy + 5.0
	check_equal(col.hit(x, y), col.options[0], "erste Zeile")
	check(col.hit(x, cy + BuildColumn.ICON_H + 0.5) == null, "Lücke zwischen Zeilen")
	check(col.hit(cx - 1.0, y) == null, "links daneben")
	check(col.hit(cx + BuildColumn.ICON_W, y) == null, "rechts daneben")
	check_equal(col.rect_of(col.options[1]), Rect2i(int(cx), int(cy) + col.rect.row_h, BuildColumn.ICON_W, BuildColumn.ICON_H), "Rechteck der Option")


func test_build_option_clicks_issue_commands() -> void:
	var r := _columns_world()
	var controller := r.new_controller(func(cmd: Dictionary) -> bool: return r.api.issue(0, cmd))
	var power := _option(r, "barracks")
	check(power.prerequisites_met, "Kaserne baubar (Kraftwerk steht)")
	check_equal(controller.click_build_option(power, UiInputEvent.ButtonId.LEFT), GameController.BuildClick.BUILD, "Linksklick baut")
	check_equal(r.audio.sounds, ["click"], "Klickton")
	check_equal(_option(r, "barracks").queued, 1, "in der Warteschlange")
	var queued := _option(r, "barracks")
	check_equal(controller.click_build_option(queued, UiInputEvent.ButtonId.RIGHT), GameController.BuildClick.CANCEL, "Rechtsklick bricht ab")
	check_equal(_option(r, "barracks").queued, 0, "abgebrochen")
	check(r.audio.sounds.has("voice:cancelled"), "Ansage")
	check_equal(controller.click_build_option(_option(r, "barracks"), UiInputEvent.ButtonId.RIGHT), GameController.BuildClick.NONE, "nichts abzubrechen")
	check_equal(controller.click_build_option(_option(r, "barracks"), UiInputEvent.ButtonId.MIDDLE), GameController.BuildClick.NONE, "Mitteltaste ohne Wirkung")
	# Voraussetzungen fehlen
	var locked := _option(r, "refinery")
	check(locked != null, "Option gelesen")
	check_equal(controller.click_build_option(_fake_option("x", false, 0, false, false), UiInputEvent.ButtonId.LEFT), GameController.BuildClick.ERROR, "Fehler bei fehlenden Voraussetzungen")
	# fertiges Gebäude: platzieren
	var ready_option := _fake_option("power", true, 1, true, false)
	check_equal(controller.click_build_option(ready_option, UiInputEvent.ButtonId.LEFT), GameController.BuildClick.PLACE, "Platzieren")
	check_equal(controller.mode_kind(), InteractionMode.Kind.PLACEMENT, "Platzierungsmodus gestartet")


func test_build_tooltip_blocked_text() -> void:
	var missing: Array[String] = ["barracks", "power"]
	check_equal(BuildTooltip.blocked_text(_blocked_option(Protocol.BlockedBy.PREREQUISITES, missing, 0)),
		"Benötigt: Kaserne, Fusionskraftwerk", "fehlende Gebäude")
	check_equal(BuildTooltip.blocked_text(_blocked_option(Protocol.BlockedBy.QUEUE_FULL, [], 0)), "Bauschleife voll", "Schleife voll")
	check_equal(BuildTooltip.blocked_text(_blocked_option(Protocol.BlockedBy.STRUCTURE_IN_PROGRESS, [], 0)), "Ein anderes Gebäude ist in Arbeit", "in Arbeit")
	check_equal(BuildTooltip.blocked_text(_blocked_option(Protocol.BlockedBy.STRUCTURE_IN_PROGRESS, [], 1)), "", "eigener Eintrag: kein Hinweis")
	check_equal(BuildTooltip.blocked_text(_blocked_option(&"", [], 0)), "", "nicht blockiert")


func _option(r: UiTestRig, item: String) -> BuildOption:
	for o in r.api.build_options(0):
		if o.item == item:
			return o
	return null


func _fake_option(item: String, prerequisites_met: bool, queued: int, ready: bool, can_queue: bool) -> BuildOption:
	var o := BuildOption.new(item, Protocol.Category.STRUCTURE)
	o.prerequisites_met = prerequisites_met
	o.queued = queued
	o.ready = ready
	o.can_queue = can_queue
	return o


func _blocked_option(blocked_by: StringName, missing: Array[String], queued: int) -> BuildOption:
	var o := BuildOption.new("x", Protocol.Category.STRUCTURE)
	o.blocked_by = blocked_by
	o.missing = missing
	o.queued = queued
	return o


func test_placement_expires_when_structure_no_longer_ready() -> void:
	var r := _columns_world()
	var controller := r.new_controller(func(cmd: Dictionary) -> bool: return r.api.issue(0, cmd))
	# noch nichts fertig: das Platzieren verfällt beim nächsten Frame
	controller.click_build_option(_fake_option("power", true, 1, true, false), UiInputEvent.ButtonId.LEFT)
	check_equal(controller.mode_kind(), InteractionMode.Kind.PLACEMENT, "Platzierungsmodus gestartet")
	controller.update(0.0)
	check_equal(controller.mode_kind(), InteractionMode.Kind.NORMAL, "Gebäude nicht fertig: Modus verfällt")
	# fertig und wartet: der Modus bleibt
	check(r.api.issue(0, Commands.build("power")), "Kraftwerk bauen")
	SimHelpers.run(r.world, 11.0)
	controller.click_build_option(_option(r, "power"), UiInputEvent.ButtonId.LEFT)
	controller.update(0.0)
	check_equal(controller.mode_kind(), InteractionMode.Kind.PLACEMENT, "fertig und wartet: Modus bleibt")


func test_game_session() -> void:
	var s := GameSession.new(MissionInfo.from_def(MissionDefs.mission_by_id(1)), "normal")
	check_equal(s.player, 0, "Spieler 0")
	check_equal(s.difficulty, "normal", "Schwierigkeit")
	check_equal(s.status(), Protocol.MissionStatus.RUNNING, "läuft")
	var events: Array[Dictionary] = []
	var silent_flags: Array[bool] = []
	s.event_dispatched.connect(func(e: Dictionary, silent: bool) -> void:
		events.append(e)
		silent_flags.append(silent))
	var simulated := s.run_ticks(60)
	check(absf(simulated - 1.0) < 1e-9, "60 Ticks = 1 s")
	check_equal(s.view.tick, 60, "Sim-Tick")
	check(absf(s.sim_time - 1.0) < 1e-9, "Spielzeit")
	s.run_ticks(0)
	check_equal(s.view.tick, 60, "0 Ticks ändern nichts")
	var before := events.size()
	s.fast_forward(120)
	check_equal(s.view.tick, 180, "vorgespult")
	check(events.size() >= before, "Ereignisse verteilt")
	for i in range(before, silent_flags.size()):
		check(silent_flags[i], "Vorspulen ist stumm")
	var cam := s.create_camera()
	var zone: Dictionary = s.view.map.zones[0]
	var c := cam.view_tiles()
	check(absf(c.position.x + c.size.x / 2.0 - (float(zone["x"]) + 0.5)) < 0.1 or cam.x == 0.0 or cam.x == cam.world_w - cam.w, "Kamera auf Startzone")
	check_equal(s.create_selection().player, 0, "Auswahl für Spieler 0")
	check(not s.issue({ "type": Protocol.Command.STOP, "ids": [99999] }), "Befehl ohne eigene Einheit wird abgelehnt")


static func _stats(units_built: int, units_lost: int, units_killed: int, buildings_lost: int, buildings_killed: int) -> PlayerStats:
	var s := PlayerStats.new()
	s.units_built = units_built
	s.units_lost = units_lost
	s.units_killed = units_killed
	s.buildings_lost = buildings_lost
	s.buildings_killed = buildings_killed
	return s


func test_mission_rating() -> void:
	var good := _stats(10, 2, 10, 0, 2)
	check_equal(MissionRating.rate_mission(good, false), 0, "Niederlage")
	check_equal(MissionRating.rate_mission(good, true), 3, "drei Sterne")
	var mid := _stats(4, 9, 3, 1, 0)
	check_equal(MissionRating.rate_mission(mid, true), 1, "ein Stern")
	var two := _stats(4, 2, 1, 0, 0)
	check_equal(MissionRating.rate_mission(two, true), 2, "zwei Sterne (wenig Verluste)")
	check_equal(MissionRating.rank_title(0), "Gescheitert", "Rang 0")
	check_equal(MissionRating.rank_title(3), "Legendär", "Rang 3")
	check_equal(MissionRating.rank_title(7), "", "unbekannt")


func test_scene_names_and_registry() -> void:
	check_equal(SceneNames.MISSION_SELECT, &"mission_select", "einheitliche Schreibweise")
	# Jede Konstante von SceneNames ist in der Fabrik eingetragen und umgekehrt (eine einzige Pflegestelle).
	var constants: Dictionary = (SceneNames as GDScript).get_script_constant_map()
	var declared: Array[StringName] = []
	for key: String in constants:
		declared.append(constants[key])
	check_equal(declared.size(), 11, "elf Szenen")
	for scene_name in declared:
		check(SceneFactory.has_scene(scene_name), "%s ist registriert" % scene_name)
	for scene_name in SceneFactory.scene_names():
		check(declared.has(scene_name), "%s steht in SceneNames" % scene_name)
	check(SceneFactory.has_scene(&"game") and not SceneFactory.has_scene(&"nope"), "Prüfung")
	check_equal(SceneFactory.resolve("missionSelect"), SceneNames.MISSION_SELECT, "alte CLI-Schreibweise")
	check_equal(SceneFactory.resolve("mission_select"), SceneNames.MISSION_SELECT, "neue CLI-Schreibweise")
	check_equal(SceneFactory.resolve("nope"), &"", "unbekannt")


func test_scene_params_derive_from_the_registry() -> void:
	var args := { "mission": "4", "back": "galaxy" }
	for scene_name in SceneFactory.scene_names():
		var kind: SceneEntry.Params = (SceneFactory.REGISTRY[scene_name] as SceneEntry).params
		var params := SceneFactory.params_from_args(args, scene_name)
		match kind:
			SceneEntry.Params.MISSION:
				check_equal(MissionParams.from_dict(params).mission_id, 4, "%s: Mission aus --mission" % scene_name)
			SceneEntry.Params.BACK:
				check_equal(BackParams.from_dict(params).back, &"galaxy", "%s: Zurück aus --back" % scene_name)
			_:
				check(params.is_empty(), "%s: keine Parameter" % scene_name)
	check_equal(SceneFactory.params_from_args({}, SceneNames.OPTIONS), BackParams.to_params(SceneNames.TITLE), "Zurück: Titel als Standard")
	check_equal(SceneFactory.params_from_args({}, SceneNames.GAME), MissionParams.to_params(1), "Mission 1 als Standard")
	check(SceneFactory.params_from_args(args, &"gibt_es_nicht").is_empty(), "unbekannte Szene: leer")
	check_equal(App.scene_params(args, SceneNames.BRIEFING), MissionParams.to_params(4), "App.scene_params nutzt das Register")


func test_build_tooltip_for_option() -> void:
	var o := BuildOption.new("power", Protocol.Category.STRUCTURE)
	o.display_name = "Fusionskraftwerk"
	o.cost = 300
	o.description = "Versorgt die Basis mit Energie."
	o.power = 100
	var tip := BuildTooltip.for_option(o, 156)
	check_equal(tip.y, 156, "Ankerhöhe")
	check_equal(tip.title, "Fusionskraftwerk  ·  300 CR", "Überschrift mit Kosten")
	check_equal(tip.lines.size(), 3, "Beschreibung, Energie, Hinweis")
	check(tip.lines[0].text == "Versorgt die Basis mit Energie." and tip.lines[0].color == "text", "Beschreibung")
	check(tip.lines[1].text == "Energie +100" and tip.lines[1].color == "green", "Energie erzeugt")
	check(tip.lines[2].text == "Linksklick: bauen  ·  Rechtsklick: abbrechen" and tip.lines[2].color == "grey", "Bedienhinweis")
	o.power = -30
	o.ready = true
	o.blocked_by = Protocol.BlockedBy.QUEUE_FULL
	var drain := BuildTooltip.for_option(o)
	check_equal(drain.lines.size(), 4, "mit Blockadegrund")
	check(drain.lines[1].text == "Bauschleife voll" and drain.lines[1].color == "red", "Blockadegrund rot")
	check(drain.lines[2].text == "Energiebedarf 30" and drain.lines[2].color == "amberDim", "Energiebedarf")
	check_equal(drain.lines[3].text, "Linksklick: platzieren", "fertig: platzieren")
	o.description = ""
	o.power = 0
	o.blocked_by = &""
	check_equal(BuildTooltip.for_option(o).lines.size(), 1, "ohne Beschreibung und Energie nur der Hinweis")


func test_sidebar_tooltip_comes_from_the_option() -> void:
	var r := _columns_world()
	var sidebar := Sidebar.new(r.controller, r.camera, r.selection, r.ports)
	sidebar.update(0.0)
	var power := _option(r, "power")
	var shown: BuildOption = null
	for col in sidebar.columns:
		for o in col.options:
			if o.item == "power":
				shown = o
	check(shown != null, "Kraftwerk in der Leiste")
	sidebar.hover_option = shown
	var tip := sidebar.tooltip()
	check(tip != null and tip.title == "%s  ·  %d CR" % [power.display_name, power.cost], "Tooltip der Seitenleiste")
	check(tip.lines[0].text == String(BuildingDefs.BUILDINGS["power"]["desc"]), "Beschreibung aus der Option (= Definition)")
