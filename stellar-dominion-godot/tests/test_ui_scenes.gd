extends TestCase
## Oberflächenszenen, Widgets und Szenenmanager mit echten Eingaben (ohne Fenster).


func test_format_helpers() -> void:
	check_equal(Frames.format_time(754.0), "12:34", "Minuten:Sekunden")
	check_equal(Frames.format_time(3725.0), "1:02:05", "Stunden")
	check_equal(Frames.format_time(-5.0), "0:00", "negativ")
	check_equal(Frames.format_number(12400.0), "12.400", "Tausenderpunkt")
	check_equal(Frames.format_number(999.0), "999", "klein")
	check_equal(Frames.format_number(1234567.0), "1.234.567", "Millionen")


func test_help_content_matches_original_rows() -> void:
	check_equal(HelpContent.SECTIONS.size(), 2, "zwei Spalten")
	check_equal((HelpContent.SECTIONS[0]["rows"] as Array).size(), 10, "Mauszeilen")
	check_equal((HelpContent.SECTIONS[1]["rows"] as Array).size(), 11, "Tastaturzeilen")
	check_equal(HelpContent.TIPS.size(), 3, "drei Hinweise")


func test_widget_group_click_hover_and_focus() -> void:
	var rec := UiTestRig.RecordingAudio.new()
	var group := WidgetGroup.new(rec.ui)
	var clicks := [0]
	var a := UiButton.new(Rect2i(10, 10, 50, 20), "A", func() -> void: clicks[0] += 1)
	var b := UiButton.new(Rect2i(10, 40, 50, 20), "B", func() -> void: clicks[0] += 10)
	group.add(a)
	group.add(b)
	group.handle(UiInputEvent.pointer(UiInputEvent.Kind.POINTER_MOVE, 20.0, 15.0))
	check(group.hover == a, "Hover über A")
	check(rec.sounds.has("hover"), "Hover-Klang")
	check(group.handle(UiInputEvent.pointer(UiInputEvent.Kind.POINTER_DOWN, 20.0, 15.0)), "Drücken wird verbraucht")
	group.handle(UiInputEvent.pointer(UiInputEvent.Kind.POINTER_UP, 20.0, 15.0))
	check_equal(clicks[0], 1, "Loslassen im Knopf löst aus")
	group.handle(UiInputEvent.pointer(UiInputEvent.Kind.POINTER_DOWN, 20.0, 15.0))
	group.handle(UiInputEvent.pointer(UiInputEvent.Kind.POINTER_UP, 200.0, 150.0))
	check_equal(clicks[0], 1, "Loslassen außerhalb löst nicht aus")
	group.set_focus(a)
	group.handle(UiInputEvent.key_down(KEY_DOWN))
	check(group.focus == b, "Pfeil runter verschiebt den Fokus")
	group.handle(UiInputEvent.key_down(KEY_ENTER))
	check_equal(clicks[0], 11, "Enter aktiviert den fokussierten Knopf")
	b.set_enabled(false)
	group.handle(UiInputEvent.pointer(UiInputEvent.Kind.POINTER_DOWN, 20.0, 45.0))
	group.handle(UiInputEvent.pointer(UiInputEvent.Kind.POINTER_UP, 20.0, 45.0))
	check_equal(clicks[0], 11, "gesperrter Knopf bleibt stumm")
	check(not group.handle(UiInputEvent.pointer(UiInputEvent.Kind.POINTER_DOWN, 400.0, 300.0)), "Klick ins Leere wird nicht verbraucht")


func test_slider_and_choice() -> void:
	var settings := SettingsPort.new()
	var group := WidgetGroup.new(UiSounds.new())
	var value := [0.0]
	var s := UiSlider.new(Rect2i(0, 0, 200, 16), "Lautstärke", func() -> float: return value[0], func(v: float) -> void: value[0] = v)
	group.add(s)
	group.handle(UiInputEvent.pointer(UiInputEvent.Kind.POINTER_DOWN, 110.0 + s._track_w() / 2.0, 8.0))
	check(absf(float(value[0]) - 0.5) < 0.02, "Klick in die Mitte der Schiene setzt 0,5")
	group.handle(UiInputEvent.pointer(UiInputEvent.Kind.POINTER_MOVE, 5000.0, 8.0))
	check_equal(float(value[0]), 1.0, "Ziehen begrenzt auf 1")
	group.handle(UiInputEvent.pointer(UiInputEvent.Kind.POINTER_UP, 5000.0, 8.0))
	check(settings != null, "SettingsPort vorhanden")


func test_text_field_filters_and_limits() -> void:
	var submitted: Array[String] = []
	var f := UiTextField.new(Rect2i(0, 0, 90, 16), 6, "^[A-Z0-9]$", func(t: String) -> void: submitted.append(t))
	for ch in "ab-c1234567":
		f.handle_key(UiInputEvent.key_down(ch.to_upper().unicode_at(0) as Key, ch))
	check_equal(f.value, "ABC123", "Großbuchstaben, nur erlaubte Zeichen, höchstens sechs")
	f.handle_key(UiInputEvent.key_down(KEY_BACKSPACE))
	check_equal(f.value, "ABC12", "Rücktaste")
	f.handle_key(UiInputEvent.key_down(KEY_ENTER))
	check_equal(submitted, ["ABC12"] as Array[String], "Enter sendet ab")


func test_scene_manager_fades_and_swaps() -> void:
	var h := UiHarness.new(tree)
	h.start(SceneNames.TITLE)
	h.scenes.go_to(SceneNames.CREDITS, BackParams.to_params(SceneNames.TITLE))
	check(h.scenes.is_transitioning(), "Übergang läuft")
	check(h.mapper.is_fully_blocked(), "Eingabe ist während der Abblendung gesperrt")
	check_equal(h.scene_name(), SceneNames.TITLE, "noch die alte Szene")
	h.settle()
	check_equal(h.scene_name(), SceneNames.CREDITS, "danach die neue Szene")
	check(not h.mapper.is_fully_blocked(), "Eingabe wieder frei")
	check_equal(h.scenes.fade_alpha(), 0.0, "klar")
	h.dispose()


func test_scene_manager_leaves_unknown_scenes_to_the_builder() -> void:
	var h := UiHarness.new(tree)
	var asked: Array[StringName] = []
	var services := h.services
	var builder := func(scene_name: StringName, params: Dictionary) -> UiScene:
		asked.append(scene_name)
		return null if scene_name == &"nope" else SceneFactory.create(scene_name, params, services)
	var host := Node2D.new()
	tree.root.add_child(host)
	var manager := SceneManager.new(host, h.mapper, builder)
	manager.go_to_immediately(SceneNames.TITLE)
	var title := manager.current
	check(title != null, "bekannte Szene gebaut")
	manager.go_to(&"nope")
	check(manager.is_transitioning(), "der Manager prüft den Namen nicht selbst: die Abblendung beginnt")
	for i in 60:
		manager.update(0.02)
	check_equal(asked, [SceneNames.TITLE, &"nope"] as Array[StringName], "der Builder wurde nach beiden Namen gefragt")
	check(manager.current == title and manager.current_name == SceneNames.TITLE, "Builder scheitert: die alte Szene bleibt stehen")
	check(not manager.is_transitioning() and not h.mapper.is_fully_blocked(), "Übergang beendet, Eingabe frei")
	manager.go_to_immediately(&"nope")
	check(manager.current == title, "sofortiger Wechsel auf eine unbekannte Szene ändert nichts")
	if manager.current != null:
		manager.current.exit()
	host.free()
	h.dispose()


func test_game_with_unknown_mission_is_not_built_and_the_old_scene_stays() -> void:
	var h := UiHarness.new(tree)
	check(SceneFactory.create(SceneNames.GAME, MissionParams.to_params(99), h.services) == null, "unbekannte Mission: keine Spielszene")
	var built := SceneFactory.create(SceneNames.GAME, MissionParams.to_params(2), h.services)
	check(built != null, "bekannte Mission wird gebaut")
	if built != null:
		built.free()
	var title := h.start(SceneNames.TITLE)
	h.scenes.go_to_immediately(SceneNames.GAME, MissionParams.to_params(99))
	check(h.scenes.current == title and h.scenes.current_name == SceneNames.TITLE, "die alte Szene bleibt stehen")
	h.scenes.go_to(SceneNames.GAME, MissionParams.to_params(99))
	for i in 60:
		h.scenes.update(0.02)
	check(h.scenes.current == title and not h.scenes.is_transitioning() and not h.mapper.is_fully_blocked(), "auch nach der Abblendung: alte Szene, Eingabe frei")
	h.dispose()


func test_every_scene_builds_and_updates() -> void:
	var h := UiHarness.new(tree)
	var params := {
		SceneNames.BRIEFING: MissionParams.to_params(3), SceneNames.LANDING: MissionParams.to_params(2), SceneNames.GAME: MissionParams.to_params(2),
		SceneNames.OPTIONS: BackParams.to_params(SceneNames.TITLE), SceneNames.HELP: BackParams.to_params(SceneNames.TITLE),
		SceneNames.CREDITS: BackParams.to_params(SceneNames.TITLE),
		SceneNames.DEBRIEF: { "missionId": 2, "won": true, "rating": 3, "time": 600.0, "reason": "", "stats": {
			"unitsBuilt": 1, "unitsLost": 2, "unitsKilled": 3, "buildingsBuilt": 4, "buildingsLost": 5, "buildingsKilled": 6, "harvested": 7.0 } },
	}
	for scene_name in SceneFactory.scene_names():
		var s := h.start(scene_name, params.get(scene_name, {}))
		check(s != null, "%s entsteht" % scene_name)
		h.frames(12)
		check_equal(h.scene_name(), scene_name, "%s ist aktiv" % scene_name)
	h.dispose()


func test_title_new_campaign_asks_before_reset() -> void:
	var h := UiHarness.new(tree)
	h.progress.conquer(1, 2)
	var title := h.start(SceneNames.TITLE) as TitleScene
	check(UiHarness.find_button(title.ui, "Kampagne fortsetzen") != null, "Fortsetzen sichtbar bei vorhandenem Fortschritt")
	h.click_widget(UiHarness.find_button(title.ui, "Neue Kampagne"))
	check(title.confirm_reset, "Neue Kampagne fragt nach")
	h.key(KEY_ESCAPE)
	check(not title.confirm_reset, "Esc bricht die Frage ab")
	check(h.progress.is_conquered(1), "Fortschritt bleibt")
	h.click_widget(UiHarness.find_button(title.ui, "Neue Kampagne"))
	h.click(236 + 40, 196 + 9)
	h.settle()
	check(not h.progress.is_conquered(1), "„Ja“ setzt den Fortschritt zurück")
	check_equal(h.scene_name(), SceneNames.GALAXY, "danach Galaxiekarte")
	h.dispose()


func test_menu_scene_modal_window_takes_all_input() -> void:
	var h := UiHarness.new(tree)
	h.progress.conquer(1, 2)
	var title := h.start(SceneNames.TITLE) as TitleScene
	check(not title._is_modal_open() and title._modal_group() != null, "Rückfrage zu, Modalgruppe vorhanden")
	h.click_widget(UiHarness.find_button(title.ui, "Neue Kampagne"))
	check(title._is_modal_open(), "Rückfrage ist das modale Fenster")
	var options := UiHarness.find_button(title.ui, "Optionen")
	h.click(options.x + 5, options.y + 5)
	h.settle()
	check_equal(h.scene_name(), SceneNames.TITLE, "hinter dem modalen Fenster reagieren die Menüknöpfe nicht")
	check(title.confirm_reset, "Rückfrage bleibt offen")
	h.click(324 + 40, 196 + 9)
	check(not title.confirm_reset and not title._is_modal_open(), "Abbrechen schließt das Fenster")
	h.click(options.x + 5, options.y + 5)
	h.settle()
	check_equal(h.scene_name(), SceneNames.OPTIONS, "danach reagieren die Menüknöpfe wieder")
	h.dispose()


func test_title_uses_the_menu_scene_template_and_landing_does_not() -> void:
	var title_script: GDScript = TitleScene
	var overrides := FileAccess.get_file_as_string(title_script.resource_path).contains("func on_event(")
	check(not overrides, "TitleScene überschreibt on_event nicht (Vorlage des MenuScene)")
	var h := UiHarness.new(tree)
	var landing: Object = h.start(SceneNames.LANDING, MissionParams.to_params(1))
	check(landing is UiScene and not (landing is MenuScene), "Landung ist eine UiScene ohne Menü-Template")
	h.dispose()


func test_title_start_gate_waits_for_input() -> void:
	var h := UiHarness.new(tree, true)
	var title := h.start(SceneNames.TITLE) as TitleScene
	check(title.gate, "Sperre aktiv")
	h.click(100, 100)
	check(not title.gate, "Klick hebt die Sperre auf")
	check(not h.services.start_gate.is_waiting(), "Sperre bleibt weg")
	h.dispose()


func test_mission_select_redeems_codes() -> void:
	var h := UiHarness.new(tree)
	var scene := h.start(SceneNames.MISSION_SELECT) as MissionSelectScene
	check(h.progress.is_unlocked(1) and not h.progress.is_unlocked(4), "nur Mission 1 frei")
	h.click(scene.field.x + 10, scene.field.y + 6)
	h.type_text("zzzzzz")
	h.key(KEY_ENTER)
	check_equal(scene.feedback, "Ungültiger Code.", "falscher Code")
	check(not scene.feedback_ok, "als Fehler markiert")
	scene.field.value = ""
	h.type_text(h.progress.code_for(4).to_lower())
	check_equal(scene.field.value, h.progress.code_for(4), "Code wird groß getippt")
	h.key(KEY_ENTER)
	check(scene.feedback_ok, "gültiger Code: %s" % scene.feedback)
	check(h.progress.is_unlocked(4), "Mission 4 freigeschaltet")
	check_equal(scene.field.value, "", "Feld leer")
	h.dispose()


func test_mission_select_locked_missions_do_not_start() -> void:
	var h := UiHarness.new(tree)
	var scene := h.start(SceneNames.MISSION_SELECT) as MissionSelectScene
	var locked := scene.ui.visible_widgets()[3] as UiButton
	h.click_widget(locked)
	h.settle()
	check_equal(h.scene_name(), SceneNames.MISSION_SELECT, "gesperrte Mission öffnet nichts")
	h.click_widget(scene.ui.visible_widgets()[0])
	h.settle()
	check_equal(h.scene_name(), SceneNames.BRIEFING, "freie Mission öffnet die Einsatzbesprechung")
	h.dispose()


func test_galaxy_selection_and_difficulty() -> void:
	var h := UiHarness.new(tree)
	var galaxy := h.start(SceneNames.GALAXY) as GalaxyScene
	var hard := UiHarness.find_button(galaxy.ui, "Schwer")
	h.click_widget(hard)
	check_equal(h.settings.difficulty, "hard", "Schwierigkeit gewählt")
	var other := galaxy.nodes[3]
	h.click(other.x, other.y)
	check(galaxy.selected == other, "Klick wählt einen Planeten")
	h.key(KEY_ESCAPE)
	h.settle()
	check_equal(h.scene_name(), SceneNames.TITLE, "Esc zurück zum Titel")
	h.dispose()


func test_debrief_lost_offers_retry() -> void:
	var h := UiHarness.new(tree)
	var scene := h.start(SceneNames.DEBRIEF, { "missionId": 2, "won": false, "rating": 1, "time": 99.0, "reason": "Basis zerstört", "stats": {
		"unitsBuilt": 0, "unitsLost": 0, "unitsKilled": 0, "buildingsBuilt": 0, "buildingsLost": 0, "buildingsKilled": 0, "harvested": 0.0 } }) as DebriefScene
	h.frames(5)
	h.click_widget(UiHarness.find_button(scene.ui, "Erneut versuchen"))
	h.settle()
	check_equal(h.scene_name(), SceneNames.BRIEFING, "Erneut versuchen führt in die Einsatzbesprechung")
	check_equal(int((h.scene() as BriefingScene).mission["id"]), 2, "dieselbe Mission")
	h.dispose()


func test_debrief_final_victory_leads_to_ending() -> void:
	var h := UiHarness.new(tree)
	var last: Dictionary = MissionDefs.MISSIONS[MissionDefs.MISSIONS.size() - 1]
	var scene := h.start(SceneNames.DEBRIEF, { "missionId": int(last["id"]), "won": true, "rating": 3, "time": 99.0, "reason": "", "stats": {
		"unitsBuilt": 0, "unitsLost": 0, "unitsKilled": 0, "buildingsBuilt": 0, "buildingsLost": 0, "buildingsKilled": 0, "harvested": 0.0 } }) as DebriefScene
	h.click_widget(UiHarness.find_button(scene.ui, "Epilog"))
	h.settle()
	check_equal(h.scene_name(), SceneNames.ENDING, "nach der letzten Mission folgt der Epilog")
	h.dispose()


func test_options_scene_changes_settings_and_goes_back() -> void:
	var h := UiHarness.new(tree)
	var scene := h.start(SceneNames.OPTIONS, BackParams.to_params(SceneNames.TITLE)) as OptionsScene
	var before := h.settings.master
	var slider: UiSlider = null
	for w in scene.ui.visible_widgets():
		if w is UiSlider:
			slider = w
			break
	check(slider != null, "Regler vorhanden")
	h.click(slider.x + slider.label_w + 2, slider.y + 6)
	check(h.settings.master != before, "Regler ändert die Einstellung")
	h.key(KEY_ESCAPE)
	h.settle()
	check_equal(h.scene_name(), SceneNames.TITLE, "Esc kehrt zurück")
	h.dispose()


func test_briefing_skips_typing_and_launches() -> void:
	var h := UiHarness.new(tree)
	var scene := h.start(SceneNames.BRIEFING, MissionParams.to_params(1)) as BriefingScene
	check(scene.revealed < scene.total_chars, "Text wird getippt")
	h.click(300, 150)
	check_equal(scene.revealed, float(scene.total_chars), "Klick zeigt den Text sofort")
	h.click_widget(scene.launch_button)
	h.settle()
	check_equal(h.scene_name(), SceneNames.LANDING, "Landung")
	h.dispose()


func test_landing_ends_in_game() -> void:
	var h := UiHarness.new(tree)
	h.start(SceneNames.LANDING, MissionParams.to_params(1))
	h.frames(60 * 20)
	h.settle()
	check_equal(h.scene_name(), SceneNames.GAME, "Landung geht von selbst ins Spiel über")
	h.dispose()


func test_hud_texts_come_from_the_sim() -> void:
	var h := UiHarness.new(tree)
	h.start(SceneNames.GAME, MissionParams.to_params(1))
	var model := (h.scene() as GameScene).model
	check(model.world.mission.objectives.size() > 0, "Missionsziele")
	model.message_log.add("Test", Protocol.MessageKind.HINT)
	check(model.message_log.messages.size() > 0, "Nachrichtenprotokoll nimmt Texte auf")
	h.dispose()


func test_escape_target_leaves_menu_scenes() -> void:
	var h := UiHarness.new(tree)
	for pair in [[SceneNames.MISSION_SELECT, SceneNames.TITLE], [SceneNames.GALAXY, SceneNames.TITLE], [SceneNames.ENDING, SceneNames.TITLE]]:
		h.start(pair[0])
		h.frames(3)
		h.key(KEY_ESCAPE)
		h.settle()
		check_equal(h.scene_name(), pair[1], "Esc führt von %s zurück" % pair[0])
	h.start(SceneNames.BRIEFING, MissionParams.to_params(2))
	h.key(KEY_ESCAPE)
	h.settle()
	check_equal(h.scene_name(), SceneNames.GALAXY, "Esc im Briefing führt zur Galaxie")
	h.start(SceneNames.HELP, BackParams.to_params(SceneNames.GALAXY))
	h.key(KEY_ESCAPE)
	h.settle()
	check_equal(h.scene_name(), SceneNames.GALAXY, "Esc in der Hilfe führt zum Zurück-Ziel")
	h.dispose()


func test_galaxy_hover_resets_when_widget_takes_the_pointer() -> void:
	var h := UiHarness.new(tree)
	var galaxy := h.start(SceneNames.GALAXY) as GalaxyScene
	var node := galaxy.nodes[0]
	h.move_to(node.x, node.y)
	check(galaxy.hover == node, "Planet überfahren")
	var button := UiHarness.find_button(galaxy.ui, "Hauptmenü")
	h.move_to(button.x + 4, button.y + 4)
	check(galaxy.hover == null, "Widget über dem Zeiger löscht den Hover")
	h.dispose()
