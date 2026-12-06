extends TestCase
## Ports der Oberfläche: Null-Objekte, Services-Fabriken, Szenenparameter, Spielmodell mit bestehender Sitzung (Start/Ende).


## Zeichnet die Aufrufe der Weltansicht auf (Ersatz für die echte `WorldView`).
class RecordingView:
	extends WorldViewPort
	var events: Array[Dictionary] = []
	var advanced: float = 0.0

	func handle_event(event: Dictionary) -> void:
		events.append(event)

	func advance(dt: float) -> void:
		advanced += dt

	func radar_tile(_x: float, _y: float, _radar: Rect2) -> Vector2:
		return Vector2(30, 28)


func _model(rig: UiTestRig.RecordingAudio, view: WorldViewPort = WorldViewPort.new()) -> GameScreenModel:
	var mission := MissionDefs.mission_by_id(1)
	var world := Sim.create_world(mission, { Sim.OPT_DIFFICULTY: "normal" })
	var ports := GameScreenPorts.new(UiPainter.new(PixelFont.new()))
	ports.sounds = rig.ui
	ports.music = rig.music
	ports.mission_audio = rig.mission
	ports.world_view = view
	return GameScreenModel.new(ports, GameSession.new(MissionInfo.from_def(mission), "normal", GameScreenModel.PLAYER, world))


func test_services_default_constructor_loads_no_assets() -> void:
	var bare := Services.new()
	check(bare.font == null and bare.painter == null and bare.sprites == null and bare.icons == null, "keine Zeichenmittel im Konstruktor")
	check(bare.ports.sounds is UiSounds and bare.ports.music is MusicPort and bare.ports.mission_audio is MissionAudioPort and bare.ports.announcer is Announcer, "Null-Objekt-Klänge")
	var full := Services.for_tests()
	check(full.font != null and full.painter != null and full.icons != null and full.cursors != null, "for_tests lädt die Zeichenmittel")
	check_equal(full.mission(3).id, 3, "Missionssuche")
	check_equal(full.missions.size(), 8, "alle Missionen")


func test_services_create_takes_ports_unchanged() -> void:
	var rig := UiTestRig.RecordingAudio.new()
	var input := InputState.new()
	var nav := SceneNavigator.new()
	var ports := ServicePorts.new()
	ports.sounds = rig.ui
	ports.music = rig.music
	ports.mission_audio = rig.mission
	ports.announcer = rig.announcer
	ports.scenes = nav
	ports.input = input
	var s := Services.create(ports, Services.TitleStart.WAIT_FOR_INPUT, Services.Storage.NOT_PERSISTENT)
	check(s.ports == ports, "Services hält die Ports als eigenes Objekt (Komposition)")
	check(s.ports.sounds == rig.ui and s.ports.music == rig.music and s.ports.mission_audio == rig.mission and s.ports.announcer == rig.announcer, "Klang-Ports übernommen")
	check(s.ports.scenes == nav and s.ports.input == input, "Navigator und Eingabezustand übernommen")
	check(s.start_gate.is_waiting() and not s.storage_persistent, "Schalter übernommen")


func test_null_objects_do_nothing() -> void:
	var sounds := UiSounds.new()
	sounds.hover()
	sounds.click()
	sounds.confirm()
	sounds.error()
	sounds.typing()
	sounds.select()
	sounds.ack_move()
	sounds.ack_attack()
	var mission := MissionAudioPort.new()
	mission.begin_mission(0, Callable())
	mission.on_event({})
	mission.update()
	mission.end_mission()
	var announcer := Announcer.new()
	announcer.announce(VoiceLines.CANNOT_PLACE)
	announcer.play_effect(SfxNames.CLICK)
	MusicPort.new().play("menu")
	var view := WorldViewPort.new()
	view.handle_event({})
	view.advance(0.1)
	check(not WorldViewPort.has_tile(view.radar_tile(1.0, 2.0, Rect2())), "kein Radar ohne Weltansicht")
	check(not InputReceiver.new().handle(UiInputEvent.key_down(KEY_A)), "Empfänger verbraucht nichts")
	var nav := SceneNavigator.new()
	nav.go_to(SceneNames.TITLE)
	nav.go_to_immediately(SceneNames.TITLE)
	check(not ProgressPort.new().has_started() and not ProgressPort.new().is_complete(), "frischer Fortschritt")
	check_equal(ProgressPort.new().try_redeem_code("X"), ProgressPort.NO_MISSION, "kein Code")


func test_text_metrics_port_null_object_and_font_adapter() -> void:
	var none := TextMetricsPort.new()
	check_equal(none.text_width("ABC"), 0, "Null-Objekt: keine Breite")
	check_equal(none.wrap_text("a b c", 1), PackedStringArray(["a b c"]), "Null-Objekt: kein Umbruch")
	var font := PixelFont.new()
	var metrics := PixelFontMetrics.new(font)
	check_equal(metrics.text_width("HALLO", 2), font.measure("HALLO", 2), "Breite wie der Pixel-Font")
	var text := "EIN LANGER SATZ FÜR DEN UMBRUCH IM NACHRICHTENPROTOKOLL"
	check_equal(metrics.wrap_text(text, 80), font.wrap_text(text, 80), "Umbruch wie der Pixel-Font")
	check(metrics.wrap_text(text, 80).size() > 1, "Text bricht tatsächlich um")


func test_model_wraps_messages_through_the_text_port() -> void:
	var rig := UiTestRig.RecordingAudio.new()
	var ports := GameScreenPorts.new(UiPainter.new(PixelFont.new()))
	ports.sounds = rig.ui
	ports.music = rig.music
	ports.mission_audio = rig.mission
	var mission := MissionDefs.mission_by_id(1)
	var plain := GameScreenModel.new(ports, GameSession.new(MissionInfo.from_def(mission), "normal", GameScreenModel.PLAYER, Sim.create_world(mission, { Sim.OPT_DIFFICULTY: "normal" })))
	plain.message_log.add("ein sehr langer Text, der mit dem Null-Objekt nicht umgebrochen wird")
	check_equal(plain.message_log.messages[0].lines.size(), 1, "Null-Objekt: eine Zeile")
	ports.text = PixelFontMetrics.new(PixelFont.new())
	var wrapped := GameScreenModel.new(ports, GameSession.new(MissionInfo.from_def(mission), "normal", GameScreenModel.PLAYER, Sim.create_world(mission, { Sim.OPT_DIFFICULTY: "normal" })))
	wrapped.message_log.add("ein sehr langer Text, der mit dem Null-Objekt nicht umgebrochen wird, aber hier bei 300 Pixeln Breite schon: mehr mehr mehr mehr")
	check(wrapped.message_log.messages[0].lines.size() > 1, "Pixel-Font-Adapter bricht um")


func test_input_state_held_actions_and_pointer() -> void:
	var state := InputState.new()
	state.set_action_held(UiActions.SCROLL_LEFT, true)
	state.set_button(UiInputEvent.ButtonId.RIGHT, true)
	state.set_shift(true)
	check(state.shift_down, "Umschalt gehalten")
	check(state.is_action_held(UiActions.SCROLL_LEFT) and not state.is_action_held(UiActions.SCROLL_RIGHT), "Aktion gehalten")
	check(state.is_button_down(UiInputEvent.ButtonId.RIGHT) and not state.is_button_down(UiInputEvent.ButtonId.LEFT), "Maustaste gehalten")
	state.clear_held()
	check(not state.is_action_held(UiActions.SCROLL_LEFT) and not state.is_button_down(UiInputEvent.ButtonId.RIGHT) and not state.shift_down, "geleert")
	state.move_to(Vector2(10, 20), InputState.PointerType.TOUCH)
	check(state.inside and state.pointer_type == InputState.PointerType.TOUCH and state.position() == Vector2(10, 20), "Zeigerposition")
	state.move_to(Vector2(-1, 20), InputState.PointerType.MOUSE)
	check(not state.inside, "außerhalb des Fensters")
	state.move_to(Vector2(10, 20), InputState.PointerType.MOUSE)
	state.leave_window()
	check(not state.inside and state.x == 10.0, "Fenster verlassen: Position bleibt, inside nicht")


func test_game_screen_ports_come_from_the_shared_ports() -> void:
	var rig := UiTestRig.RecordingAudio.new()
	var shared := ServicePorts.new()
	shared.sounds = rig.ui
	shared.announcer = rig.announcer
	shared.mission_audio = rig.mission
	var view := WorldViewPort.new()
	var text := TextMetricsPort.new()
	var painter := UiPainter.new(PixelFont.new())
	var g := GameScreenPorts.from_services(shared, painter, text, view)
	check(g.sounds == shared.sounds and g.announcer == shared.announcer and g.mission_audio == shared.mission_audio, "Klang-Ports: dieselben Objekte")
	check(g.settings == shared.settings and g.progress == shared.progress and g.scenes == shared.scenes and g.input == shared.input and g.music == shared.music, "übrige Ports: dieselben Objekte")
	check(g.painter == painter and g.text == text and g.world_view == view, "Zeichenmittel, Textmessung und Weltansicht")
	var as_object: Object = g
	check(not (as_object is ServicePorts), "keine Vererbung von ServicePorts")


func test_start_gate_releases_once() -> void:
	var gate := StartGate.new(true)
	check(gate.is_waiting(), "wartet")
	gate.release()
	check(not gate.is_waiting(), "frei")
	gate.release()
	check(not gate.is_waiting(), "bleibt frei")
	check(not StartGate.new().is_waiting(), "Standard: wartet nicht")


func test_scene_params_roundtrip_and_validation() -> void:
	check_equal(MissionParams.from_dict(MissionParams.to_params(5)).mission_id, 5, "Missions-Id")
	check_equal(BackParams.from_dict({}).back, SceneNames.TITLE, "Zurück-Ziel Standard")
	check_equal(BackParams.from_dict(BackParams.to_params(SceneNames.GALAXY)).back, SceneNames.GALAXY, "Zurück-Ziel")
	var stats := PlayerStats.new()
	stats.units_built = 1
	var d := DebriefParams.from_dict(DebriefParams.new(4, true, stats, 3, 61.5, "").to_dict())
	check(d.mission_id == 4 and d.won and d.rating == 3 and is_equal_approx(d.time, 61.5) and d.stats == stats, "Nachbesprechung")


func test_model_with_existing_session_starts_and_shuts_down_cleanly() -> void:
	var rig := UiTestRig.RecordingAudio.new()
	var view := RecordingView.new()
	var model := _model(rig, view)
	check(model.world == model.session.view, "Welt der übergebenen Sitzung")
	check_equal(rig.mission.begun, 0, "Konstruktor beginnt keinen Klang")
	check(rig.sounds.is_empty(), "Konstruktor spielt keine Musik")
	check_equal(rig.mission.line_spoken.get_connections().size(), 0, "keine Verbindung vor start()")
	model.start()
	model.start()
	check_equal(rig.mission.begun, 1, "start ist idempotent")
	check_equal(rig.sounds, ["music:%s" % MissionDefs.mission_by_id(1)["biome"]], "Biom-Musik")
	check_equal(rig.mission.line_spoken.get_connections().size(), 1, "eine Untertitel-Verbindung")
	check_equal(model.session.event_dispatched.get_connections().size(), 1, "eine Ereignis-Verbindung")
	model.update(1.0 / 30.0)
	check(view.advanced > 0.0, "Weltansicht rückt vor")
	model.shutdown()
	model.shutdown()
	check_equal(rig.mission.ended, 1, "shutdown ist idempotent")
	check_equal(rig.mission.line_spoken.get_connections().size(), 0, "Untertitel-Verbindung gelöst")
	check_equal(model.session.event_dispatched.get_connections().size(), 0, "Ereignis-Verbindung gelöst")
	model.start()
	check_equal(rig.mission.line_spoken.get_connections().size(), 1, "erneuter Start verbindet wieder genau einmal")
	model.shutdown()


func test_model_forwards_events_to_view_and_sound() -> void:
	var rig := UiTestRig.RecordingAudio.new()
	var view := RecordingView.new()
	var model := _model(rig, view)
	model.start()
	model.session.event_dispatched.emit({ "type": "nothing" }, false)
	model.session.event_dispatched.emit({ "type": "nothing" }, true)
	check_equal(view.events.size(), 2, "Weltansicht sieht alle Ereignisse")
	check_equal(rig.mission.events.size(), 1, "Klang nur ohne stilles Vorspulen")
	model.shutdown()


func test_model_sidebar_uses_radar_port() -> void:
	var rig := UiTestRig.RecordingAudio.new()
	var model := _model(rig, RecordingView.new())
	# Radar braucht Strom und Gebäude; den Umweg über das Port prüfen wir direkt an der Seitenleiste.
	model.world.players[0].has_radar = true
	var before := model.camera.view_pixels()
	var r := Layout.RADAR
	model.sidebar.handle(UiInputEvent.pointer(UiInputEvent.Kind.POINTER_DOWN, r.position.x + 5.0, r.position.y + 5.0))
	check(model.camera.view_pixels() != before, "Radarklick zentriert die Kamera auf die Kachel des Ports")
	var center := model.camera.view_pixels().get_center() / float(Const.TILE)
	check(center.distance_to(Vector2(30, 28)) < 1.5, "Kamera blickt auf Kachel (30, 28)")
