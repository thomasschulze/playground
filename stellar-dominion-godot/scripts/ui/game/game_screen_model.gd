class_name GameScreenModel
extends RefCounted
## Komposition und Ablauf des Spielbildschirms ohne Zeichnen (Port der Logik von ui/scenes/GameScene.js): Sim-Sitzung,
## Kamera, Auswahl, Spielsteuerung, Seitenleiste, Nachrichtenprotokoll, Pausenmenü, Tempo/Pause und die Erkennung des
## Missionsendes. Die Szene `GameScene` zeichnet nur; Tests treiben das Modell direkt (auch ohne Renderer).
##
## Ereignisfluss einer Sim-Meldung (wie im JS): Weltansicht (Effekte) → Klang (nicht beim stillen Vorspulen) → Szenenlogik.

const PLAYER := 0
## Sekunden zwischen Missionsende und Nachbesprechung
const END_DELAY := 4.5

var services: Services
var mission_id: int
var mission: Dictionary
var session: GameSession
var world: SimulationApi
var camera: Camera
var selection: Selection
var controller: GameController
var sidebar: Sidebar
var message_log: MessageLog
var pause_menu: PauseMenu
## Weltansicht für Effekte und Minimap (optional; Tests ohne Renderer lassen sie weg)
var view: WorldView = null
var paused: bool = false
## Endstand der Mission (`&"won"` / `&"lost"`) ab Erkennung, sonst leer
var ending_status: StringName = &""
var ending_time: float = 0.0
var loss_reason: String = ""

var _loop: GameLoop = GameLoop.new()
var _ending_done: bool = false
var _mapper: InputMapper = null


func _init(scene_services: Services, mission_number: int) -> void:
	services = scene_services
	mission_id = mission_number
	mission = services.mission(mission_number)
	session = GameSession.new(mission, String(services.settings.get_value("difficulty")), PLAYER)
	world = session.world
	camera = session.create_camera()
	selection = session.create_selection()
	controller = GameController.new(world, PLAYER, camera, selection, services.audio, services.settings, services.input,
			func(cmd: Dictionary) -> void: session.issue(cmd))
	sidebar = Sidebar.new(world, PLAYER, camera, controller, null, services.audio, open_menu)
	message_log = MessageLog.new(_wrap_text)
	pause_menu = PauseMenu.new(services.painter, services.audio, services.settings, func() -> MissionState: return world.mission,
			close_menu, _restart, _abandon)
	session.event_dispatched.connect(_on_session_event)
	services.audio.subtitle.connect(message_log.add_subtitle)
	services.audio.begin_mission_audio(PLAYER, camera.view_tiles)
	services.audio.play_music(String(mission["biome"]))


## Verbindet die Weltansicht (Effekte, Minimap) mit dem Modell.
func attach_view(world_view: WorldView) -> void:
	view = world_view
	sidebar.minimap = world_view.minimap


## Beendet die Sitzung: löst die Klangverbindungen.
func shutdown() -> void:
	if session.event_dispatched.is_connected(_on_session_event):
		session.event_dispatched.disconnect(_on_session_event)
	if services.audio.subtitle.is_connected(message_log.add_subtitle):
		services.audio.subtitle.disconnect(message_log.add_subtitle)
	services.audio.end_mission_audio()


func _wrap_text(text: String, width: int) -> Array[String]:
	var lines: Array[String] = []
	lines.assign(services.font.wrap_text(text, width))
	return lines


func _restart() -> void:
	services.scenes.go(SceneNames.GAME, { "missionId": mission_id })


func _abandon() -> void:
	services.scenes.go(SceneNames.GALAXY)


# ---------------------------------------------------------------- Zustand

## Steht die Simulation still (Pausenmenü oder P)?
func is_halted() -> bool:
	return pause_menu.is_open or paused


func has_ended() -> bool:
	return ending_status != &""


func open_menu(start_page: StringName = PauseMenu.PAGE_MAIN) -> void:
	controller.reset_mode()
	pause_menu.show_menu(start_page)
	_sync_mapper()


func close_menu() -> void:
	pause_menu.hide_menu()
	_sync_mapper()


func toggle_pause() -> void:
	paused = not paused
	services.audio.ui_click()
	_sync_mapper()


## Zeigerart für den Mauszeiger.
func cursor() -> StringName:
	if pause_menu.is_open or has_ended() or services.input.x >= Layout.VIEW_W:
		return UiCursors.Kind.DEFAULT
	return controller.cursor()


# ---------------------------------------------------------------- Eingabe

## Verbindet das Modell mit dem Eingabeübersetzer: Spielsteuerung, Szenentasten und Vorab-Handler (Menü, Seitenleiste).
func bind_input(mapper: InputMapper) -> void:
	_mapper = mapper
	mapper.controller = controller
	mapper.scene_keys_enabled = true
	mapper.pre_handler = pre_handle
	if not mapper.scene_key.is_connected(on_scene_key):
		mapper.scene_key.connect(on_scene_key)
	_sync_mapper()


func unbind_input(mapper: InputMapper) -> void:
	if mapper.scene_key.is_connected(on_scene_key):
		mapper.scene_key.disconnect(on_scene_key)
	mapper.pre_handler = Callable()
	mapper.controller = null
	mapper.blocked = false
	mapper.paused = false
	_mapper = null


func _sync_mapper() -> void:
	if _mapper == null:
		return
	_mapper.blocked = has_ended()
	_mapper.paused = paused and not pause_menu.is_open


## Vorab-Handler des Übersetzers: offenes Menü verbraucht alles, sonst die Seitenleiste.
func pre_handle(ev: Dictionary) -> bool:
	if pause_menu.is_open:
		return pause_menu.handle(ev)
	return sidebar.handle(ev)


## Szenenweite Tasten (`menu`, `pause`, `help`, `speed_up`, `speed_down`).
func on_scene_key(action: StringName) -> void:
	if pause_menu.is_open:
		if action == &"menu":
			pause_menu.escape()
		return
	match action:
		&"menu":
			open_menu()
		&"pause":
			toggle_pause()
		&"help":
			open_menu(PauseMenu.PAGE_HELP)
		&"speed_up":
			services.settings.step_game_speed(1)
			services.audio.ui_click()
		&"speed_down":
			services.settings.step_game_speed(-1)
			services.audio.ui_click()


# ---------------------------------------------------------------- Zeitablauf

## Einen Frame vorrücken (`dt` in Sekunden Echtzeit).
func update(dt: float) -> void:
	if is_halted():
		if pause_menu.is_open:
			pause_menu.update(dt)
		services.audio.update_mission_audio()
		return
	controller.update(dt)
	var ticks := _loop.advance(dt, float(services.settings.get_value("gameSpeed")))
	var simulated := session.run_ticks(ticks)
	if view != null:
		view.advance(simulated)
	services.audio.update_mission_audio()
	sidebar.update(dt)
	message_log.update(dt)
	_check_end(dt)


## Führt `ticks` Sim-Schritte sofort aus (Debug und Tests), ohne Klang.
func fast_forward(ticks: int) -> void:
	session.fast_forward(ticks)


func _check_end(dt: float) -> void:
	var status := session.status()
	if status == Protocol.MissionStatus.RUNNING:
		return
	if not has_ended():
		ending_status = status
		ending_time = 0.0
		controller.reset_mode()
		_sync_mapper()
	ending_time += dt
	if ending_time >= END_DELAY:
		_finish_mission()


func _finish_mission() -> void:
	if _ending_done:
		return
	_ending_done = true
	var won := ending_status == Protocol.MissionStatus.WON
	var stats: Dictionary = world.stats[PLAYER].duplicate()
	var rating := MissionRating.rate_mission(stats, won)
	if won:
		services.progress.conquer(mission_id, rating)
	services.scenes.go(SceneNames.DEBRIEF, {
		"missionId": mission_id, "won": won, "stats": stats, "rating": rating, "time": world.time, "reason": loss_reason,
	})


# ---------------------------------------------------------------- Sim-Ereignisse

func _on_session_event(e: Dictionary, silent: bool) -> void:
	if view != null:
		view.handle_event(e)
	if not silent:
		services.audio.mission_event(e)
	_on_event(e)


func _on_event(e: Dictionary) -> void:
	var owner := int(e.get("owner", -99))
	var x := float(e.get("x", 0.0))
	var y := float(e.get("y", 0.0))
	match StringName(String(e.get("type", ""))):
		Protocol.Event.MESSAGE_POSTED:
			message_log.add(String(e.get("text", "")), StringName(String(e.get("kind", Protocol.MessageKind.HINT))))
		Protocol.Event.UNDER_ATTACK:
			if owner == PLAYER:
				_alert(x, y)
		Protocol.Event.BEAST_SURFACED:
			if world.is_visible(PLAYER, x, y):
				_alert(x, y)
		Protocol.Event.OBJECTIVE_COMPLETED:
			var index := int(e.get("index", -1))
			if index >= 0 and index < world.mission.objectives.size():
				message_log.add("Ziel erfüllt: %s" % world.mission.objectives[index]["text"], Protocol.MessageKind.OBJECTIVE)
		Protocol.Event.DEPLOY_FAILED:
			if owner == PLAYER:
				message_log.add(_deploy_failed_text(), Protocol.MessageKind.WARNING)
				services.audio.say_voice(VoiceLines.CANNOT_PLACE)
		Protocol.Event.DROPSHIP_LANDED:
			if owner == PLAYER:
				controller.note_alert(x, y)
		Protocol.Event.MISSION_LOST:
			loss_reason = String(e.get("reason", ""))


## Radar-Ping und Alarmposition (Leertaste springt dorthin).
func _alert(x: float, y: float) -> void:
	sidebar.ping(x, y)
	controller.note_alert(x, y)


## Warnung, wenn die MBF nicht entfalten kann; die Fläche kommt aus den Datentabellen.
static func _deploy_failed_text() -> String:
	var size: Array = BuildingDefs.BUILDINGS[UnitDefs.UNITS["mcv"]["deploysTo"]]["size"]
	return "Aufbau hier nicht möglich – freie, feste Fläche (%dx%d) benötigt." % [int(size[0]), int(size[1])]
