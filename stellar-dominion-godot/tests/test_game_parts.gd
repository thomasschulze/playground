extends TestCase
## Teile des Spielbildschirms: Befehlsfabrik `UiCommands`, `MissionEndTracker`, `GameEventRouter`, `HudState`; dazu die
## lesende Ereignissicht `SimEvent` und `Names`.


class RecordingProgress:
	extends ProgressPort
	var conquered: Array[Array] = []

	func conquer(id: int, rating: int) -> void:
		conquered.append([id, rating])


class RecordingNavigator:
	extends SceneNavigator
	var visits: Array[Array] = []

	func go_to(scene_name: StringName, params: Dictionary = {}) -> void:
		visits.append([scene_name, params])


class RecordingView:
	extends WorldViewPort
	var events: Array[Dictionary] = []

	func handle_event(event: Dictionary) -> void:
		events.append(event)


func _session() -> GameSession:
	var mission := MissionDefs.mission_by_id(1)
	return GameSession.new(mission, "normal", GameScreenModel.PLAYER)


# ---------------------------------------------------------------- UiCommands

func test_ui_commands_have_the_sim_dictionary_shapes() -> void:
	var ids: Array[int] = [3, 4]
	var move := UiCommands.move(ids, 12.5, 8.5)
	check_equal(move, { "type": &"move", "ids": [3, 4], "x": 12.5, "y": 8.5 }, "move")
	check_equal(UiCommands.attack_move(ids, 1.5, 2.5), { "type": &"attackMove", "ids": [3, 4], "x": 1.5, "y": 2.5 }, "attackMove")
	check_equal(UiCommands.attack(ids, 9), { "type": &"attack", "ids": [3, 4], "targetId": 9 }, "attack")
	check_equal(UiCommands.harvest(ids, 5.5, 6.5), { "type": &"harvest", "ids": [3, 4], "x": 5.5, "y": 6.5 }, "harvest")
	check_equal(UiCommands.enter(ids, 7), { "type": &"enter", "ids": [3, 4], "targetId": 7 }, "enter")
	check_equal(UiCommands.stop(ids), { "type": &"stop", "ids": [3, 4] }, "stop")
	check_equal(UiCommands.deploy(11), { "type": &"deploy", "id": 11 }, "deploy")
	check_equal(UiCommands.build("power"), { "type": &"build", "item": "power" }, "build")
	check_equal(UiCommands.cancel("power"), { "type": &"cancel", "item": "power" }, "cancel")
	check_equal(UiCommands.place("power", Vector2i(8, 4)), { "type": &"place", "item": "power", "tx": 8, "ty": 4 }, "place")
	check_equal(UiCommands.sell(12), { "type": &"sell", "id": 12 }, "sell")
	check_equal(UiCommands.set_repair(12, true), { "type": &"setRepair", "id": 12, "enabled": true }, "setRepair")
	check_equal(String(move["type"]), "move", "Typ ist der Protokollname")


func test_ui_commands_keep_key_order_of_the_hand_built_dictionaries() -> void:
	check_equal(UiCommands.attack([1], 2).keys(), ["type", "ids", "targetId"], "Schlüsselreihenfolge attack")
	check_equal(UiCommands.place("power", Vector2i(1, 2)).keys(), ["type", "item", "tx", "ty"], "Schlüsselreihenfolge place")
	check_equal(UiCommands.set_repair(1, false).keys(), ["type", "id", "enabled"], "Schlüsselreihenfolge setRepair")


func test_ui_commands_are_accepted_by_the_sim() -> void:
	var world := SimHelpers.create_test_world(10000.0, 32, 32)
	var api := UiTestRig.DeployApi.new(world)
	var tank := world.add_unit("tank", 0, 4.5, 4.5)
	var ids: Array[int] = [tank.id]
	check(api.issue(0, UiCommands.move(ids, 8.5, 8.5)), "move angenommen")
	check(api.issue(0, UiCommands.attack_move(ids, 9.5, 9.5)), "attackMove angenommen")
	check(api.issue(0, UiCommands.stop(ids)), "stop angenommen")
	world.add_building("cyard", 0, 4, 12, true)
	check(api.issue(0, UiCommands.build("power")), "build angenommen")
	check(api.issue(0, UiCommands.cancel("power")), "cancel angenommen")


func test_context_order_executes_commands_and_acknowledges() -> void:
	var r := UiTestRig.new()
	var issued: Array[Dictionary] = []
	var ctx := ModeContext.new(r.api, 0, r.selection, r.audio.ui, r.audio.announcer, func(cmd: Dictionary) -> bool:
		issued.append(cmd)
		return true)
	var ids: Array[int] = [1, 2]
	ContextOrder.with_command(UiCursors.Kind.MOVE, UiCommands.move(ids, 1.5, 2.5), ContextOrder.Ack.MOVE).execute(ctx)
	check_equal(issued, [UiCommands.move(ids, 1.5, 2.5)], "Befehl ausgegeben")
	check_equal(r.audio.sounds, ["ack_move"], "Bewegungsquittung")
	ContextOrder.with_command(UiCursors.Kind.ATTACK, UiCommands.attack(ids, 7), ContextOrder.Ack.ATTACK).execute(ctx)
	check_equal(r.audio.sounds, ["ack_move", "ack_attack"], "Angriffsquittung")
	ContextOrder.with_command(UiCursors.Kind.DEPLOY, UiCommands.deploy(3), ContextOrder.Ack.NONE).execute(ctx)
	check_equal(issued.size(), 3, "dritter Befehl ausgegeben")
	check_equal(r.audio.sounds.size(), 2, "ohne Quittung kein Ton")


func test_structure_tools_issue_their_own_commands() -> void:
	var r := UiTestRig.new()
	var b := r.world.add_building("power", 0, 4, 4, true)
	var issued: Array[Dictionary] = []
	var ctx := ModeContext.new(r.api, 0, r.selection, r.audio.ui, r.audio.announcer, func(cmd: Dictionary) -> bool:
		issued.append(cmd)
		return true)
	var hover := HoverInfo.new()
	hover.target = b
	var sell := SellMode.new(ctx)
	check_equal(sell.cursor(hover), UiCursors.Kind.SELL, "Verkaufszeiger")
	sell.click(hover)
	check_equal(issued, [UiCommands.sell(b.id)], "Verkaufsbefehl")
	var repair := RepairMode.new(ctx)
	check_equal(repair.cursor(hover), UiCursors.Kind.NOPE, "unbeschädigtes Gebäude: nicht reparierbar")
	repair.click(hover)
	check_equal(issued.size(), 1, "unbeschädigt: kein Befehl")
	b.hp = b.max_hp / 2.0
	check_equal(repair.cursor(hover), UiCursors.Kind.REPAIR, "beschädigt: Reparaturzeiger")
	repair.click(hover)
	check_equal(issued[1], UiCommands.set_repair(b.id, true), "Reparaturbefehl schaltet ein")


# ---------------------------------------------------------------- MissionEndTracker

func test_end_tracker_detects_end_once_and_goes_to_debrief() -> void:
	var session := _session()
	var progress := RecordingProgress.new()
	var nav := RecordingNavigator.new()
	var tracker := MissionEndTracker.new(session, progress, nav)
	var seen: Array[StringName] = []
	tracker.ended.connect(func(status: StringName) -> void: seen.append(status))
	tracker.update(1.0)
	check(not tracker.has_ended() and seen.is_empty(), "läuft: nichts erkannt")
	check_equal(tracker.status, Protocol.MissionStatus.RUNNING, "Stand läuft")
	session.world.mission.status = Protocol.MissionStatus.WON
	tracker.update(0.5)
	check(tracker.has_ended(), "Ende erkannt")
	check_equal(seen, [Protocol.MissionStatus.WON], "Signal genau einmal mit dem Ergebnis")
	check(is_equal_approx(tracker.time, 0.5), "Zeit seit der Erkennung")
	tracker.update(1.0)
	check_equal(seen.size(), 1, "kein zweites Signal")
	check(nav.visits.is_empty(), "vor Ablauf der Verzögerung keine Navigation")
	tracker.update(MissionEndTracker.END_DELAY)
	check_equal(nav.visits.size(), 1, "Navigation zur Nachbesprechung")
	check_equal(nav.visits[0][0], SceneNames.DEBRIEF, "Ziel Nachbesprechung")
	var debrief := DebriefParams.from_dict(nav.visits[0][1])
	check(debrief.mission_id == 1 and debrief.won, "Nachbesprechung: Mission 1, gewonnen")
	check_equal(progress.conquered.size(), 1, "Sieg erobert die Mission")
	check_equal(progress.conquered[0][0], 1, "Mission 1 erobert")
	tracker.update(5.0)
	check_equal(nav.visits.size(), 1, "Navigation nur einmal")


func test_end_tracker_loss_keeps_reason_and_does_not_conquer() -> void:
	var session := _session()
	var progress := RecordingProgress.new()
	var nav := RecordingNavigator.new()
	var tracker := MissionEndTracker.new(session, progress, nav)
	tracker.note_loss_reason("Basis zerstört")
	session.world.mission.status = Protocol.MissionStatus.LOST
	tracker.update(MissionEndTracker.END_DELAY + 1.0)
	check(progress.conquered.is_empty(), "Niederlage erobert nichts")
	check_equal(tracker.status, Protocol.MissionStatus.LOST, "Stand verloren")
	var debrief := DebriefParams.from_dict(nav.visits[0][1])
	check(not debrief.won and debrief.rating == 0 and debrief.reason == "Basis zerstört", "Nachbesprechung mit Grund")


# ---------------------------------------------------------------- GameEventRouter

func _router(session: GameSession, rig: UiTestRig.RecordingAudio, view: WorldViewPort, log: MessageLog) -> GameEventRouter:
	return GameEventRouter.new(session.world, GameScreenModel.PLAYER, log, view, rig.mission, rig.announcer)


func test_router_forwards_to_view_and_sound_unless_silent() -> void:
	var rig := UiTestRig.RecordingAudio.new()
	var view := RecordingView.new()
	var router := _router(_session(), rig, view, MessageLog.new())
	router.dispatch({ "type": "nothing" }, false)
	router.dispatch({ "type": "nothing" }, true)
	check_equal(view.events.size(), 2, "Weltansicht sieht alles")
	check_equal(rig.mission.events.size(), 1, "Klang nur ohne stilles Vorspulen")


func test_router_logs_messages_and_objectives() -> void:
	var session := _session()
	var rig := UiTestRig.RecordingAudio.new()
	var log := MessageLog.new()
	var router := _router(session, rig, WorldViewPort.new(), log)
	router.dispatch({ "type": Protocol.Event.MESSAGE_POSTED, "text": "Hallo", "kind": Protocol.MessageKind.WARNING }, false)
	router.dispatch({ "type": Protocol.Event.MESSAGE_POSTED, "text": "Ohne Art" }, false)
	check_equal(log.messages.size(), 2, "zwei Meldungen")
	check_equal(log.messages[0].kind, Protocol.MessageKind.WARNING, "Art übernommen")
	check_equal(log.messages[1].kind, Protocol.MessageKind.HINT, "ohne Art: Hinweis")
	router.dispatch({ "type": Protocol.Event.OBJECTIVE_COMPLETED, "index": 0 }, false)
	check_contains(log.messages[2].text, "Ziel erfüllt: ", "Zielmeldung")
	router.dispatch({ "type": Protocol.Event.OBJECTIVE_COMPLETED, "index": 99 }, false)
	check_equal(log.messages.size(), 3, "ungültiger Zielindex ignoriert")


func test_router_raises_alerts_only_for_own_attacks() -> void:
	var rig := UiTestRig.RecordingAudio.new()
	var router := _router(_session(), rig, WorldViewPort.new(), MessageLog.new())
	var alerts: Array[Vector2] = []
	var arrivals: Array[Vector2] = []
	var losses: Array[String] = []
	router.alert_raised.connect(func(pos: Vector2) -> void: alerts.append(pos))
	router.arrival_noted.connect(func(pos: Vector2) -> void: arrivals.append(pos))
	router.loss_reported.connect(func(reason: String) -> void: losses.append(reason))
	router.dispatch({ "type": Protocol.Event.UNDER_ATTACK, "owner": 1, "x": 3.0, "y": 4.0 }, false)
	router.dispatch({ "type": Protocol.Event.UNDER_ATTACK, "x": 3.0, "y": 4.0 }, false)
	check(alerts.is_empty(), "Angriffe auf andere und ohne Besitzer lösen keinen Alarm aus")
	router.dispatch({ "type": Protocol.Event.UNDER_ATTACK, "owner": 0, "x": 3.0, "y": 4.0 }, false)
	check_equal(alerts, [Vector2(3, 4)] as Array[Vector2], "Alarm mit Position")
	router.dispatch({ "type": Protocol.Event.DROPSHIP_LANDED, "owner": 1, "x": 9.0, "y": 9.0 }, false)
	router.dispatch({ "type": Protocol.Event.DROPSHIP_LANDED, "owner": 0, "x": 7.0, "y": 8.0 }, false)
	check_equal(arrivals, [Vector2(7, 8)] as Array[Vector2], "eigene Landung")
	router.dispatch({ "type": Protocol.Event.MISSION_LOST, "reason": "weg" }, false)
	check_equal(losses, ["weg"], "Niederlagengrund")


func test_router_announces_failed_deploy() -> void:
	var rig := UiTestRig.RecordingAudio.new()
	var log := MessageLog.new()
	var router := _router(_session(), rig, WorldViewPort.new(), log)
	router.dispatch({ "type": Protocol.Event.DEPLOY_FAILED, "owner": 1 }, false)
	check(log.messages.is_empty() and rig.sounds.is_empty(), "fremdes Entfalten bleibt still")
	router.dispatch({ "type": Protocol.Event.DEPLOY_FAILED, "owner": 0 }, false)
	check_equal(log.messages[0].kind, Protocol.MessageKind.WARNING, "Warnung im Protokoll")
	check_contains(log.messages[0].text, "Aufbau hier nicht möglich", "Text")
	check_equal(rig.sounds, ["voice:" + VoiceLines.CANNOT_PLACE], "Ansage")


# ---------------------------------------------------------------- HudState

func test_hud_state_reflects_the_running_game() -> void:
	var session := _session()
	var ports := GameScreenPorts.new(UiPainter.new(PixelFont.new()))
	var model := GameScreenModel.new(ports, session)
	var hud := model.hud_state()
	check(hud.mission == session.world.mission and hud.messages == model.message_log, "Mission und Protokoll")
	check(not hud.show_pause and not hud.has_ended(), "läuft")
	check(is_equal_approx(hud.game_speed, float(ports.settings.game_speed)), "Spieltempo")
	model.toggle_pause()
	check(model.hud_state().show_pause, "Pause per Taste")
	model.open_menu()
	check(not model.hud_state().show_pause, "mit offenem Menü kein PAUSE-Banner")
	model.close_menu()
	session.world.mission.status = Protocol.MissionStatus.LOST
	model.paused = false
	model.update(0.25)
	var ended := model.hud_state()
	check(ended.has_ended() and ended.end_status == Protocol.MissionStatus.LOST, "Endstand")
	check(is_equal_approx(ended.end_time, 0.25), "Zeit seit dem Ende")


# ---------------------------------------------------------------- SimEvent, Names

func test_sim_event_reads_owner_and_position() -> void:
	var e := SimEvent.new({ "type": "underAttack", "owner": 0, "x": 3.5, "y": 4.0, "killerOwner": null })
	check_equal(e.type, &"underAttack", "Typ")
	check_equal(e.owner(), 0, "Besitzer")
	check(e.is_owned_by(0) and not e.is_owned_by(1), "gehört dem Spieler")
	check_equal(e.pos(), Vector2(3.5, 4.0), "Position")
	check_equal(e.owner("killerOwner"), SimEvent.NO_OWNER, "null zählt als fehlend")
	check(not e.is_owned_by(SimEvent.NO_OWNER - 1, "gibtEsNicht"), "fehlendes Feld gehört niemandem")
	var bare := SimEvent.new({ "type": "lowPower" })
	check_equal(bare.owner(), SimEvent.NO_OWNER, "Besitzer fehlt")
	check_equal(bare.pos(), Vector2.ZERO, "Position fehlt")
	check_equal(bare.number("size"), 0.0, "Zahl fehlt")
	check_equal(bare.text("reason", "x"), "x", "Text mit Ersatz")


func test_names_resolve_units_and_buildings() -> void:
	check_equal(Names.of("tank"), String(UnitDefs.UNITS["tank"]["name"]), "Einheit")
	check_equal(Names.of("power"), String(BuildingDefs.BUILDINGS["power"]["name"]), "Gebäude")
	check_equal(Names.of("gibt_es_nicht"), "gibt_es_nicht", "unbekannt: Schlüssel selbst")
