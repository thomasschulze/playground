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
## Einstellungen (Tempo für die Anzeige im HUD)
var settings: SettingsPort
var paused: bool = false
## Endstand der Mission (`&"won"` / `&"lost"`) ab Erkennung, sonst leer
var ending_status: StringName = &""
var ending_time: float = 0.0
var loss_reason: String = ""

var _ports: GameScreenPorts
var _loop: GameLoop = GameLoop.new()
var _started: bool = false
var _ending_done: bool = false
var _mapper: InputMapper = null


## `mission_def`: Eintrag aus `MissionDefs`. `existing_session`: bereits aufgebaute Sitzung (Tests, oder die Szene, die die
## Weltansicht um dieselbe Welt baut); ohne sie entsteht eine neue Sim-Welt mit der Schwierigkeit der Einstellungen.
## Der Konstruktor verbindet nichts nach außen: Musik, Einsatzklang und Ereignisse beginnen erst mit `start()`.
func _init(mission_def: Dictionary, game_ports: GameScreenPorts, existing_session: GameSession = null) -> void:
	_ports = game_ports
	settings = game_ports.settings
	mission = mission_def
	mission_id = int(mission_def["id"])
	session = existing_session if existing_session != null else GameSession.new(mission_def, settings.difficulty, PLAYER)
	world = session.world
	camera = session.create_camera()
	selection = session.create_selection()
	controller = GameController.new(camera, selection, game_ports.sounds, game_ports.mission_audio, settings, game_ports.input,
			func(cmd: Dictionary) -> bool: return session.issue(cmd))
	sidebar = Sidebar.new(controller, game_ports.world_view.radar_tile, game_ports.sounds, game_ports.mission_audio, open_menu)
	message_log = MessageLog.new(_wrap_text)
	pause_menu = PauseMenu.new(game_ports.painter, game_ports.sounds, settings, func() -> MissionState: return world.mission,
			close_menu, _restart, _abandon)


## Beginnt den Einsatz: Ereignisse der Sitzung, Untertitel, Einsatzklang und Biom-Musik. Gegenstück: `shutdown`.
func start() -> void:
	if _started:
		return
	_started = true
	session.event_dispatched.connect(_on_session_event)
	_ports.mission_audio.subtitle.connect(message_log.add_subtitle)
	_ports.mission_audio.begin_mission(PLAYER, camera.view_tiles)
	_ports.music.play(String(mission["biome"]))


## Beendet den Einsatz: löst alle Verbindungen und den Einsatzklang (mehrfach aufrufbar). Die Musik läuft bewusst weiter:
## Die nächste Szene (Nachbesprechung, Neustart) wählt sie beim Betreten selbst, ein Stopp würde denselben Titel neu starten.
func shutdown() -> void:
	if not _started:
		return
	_started = false
	if session.event_dispatched.is_connected(_on_session_event):
		session.event_dispatched.disconnect(_on_session_event)
	if _ports.mission_audio.subtitle.is_connected(message_log.add_subtitle):
		_ports.mission_audio.subtitle.disconnect(message_log.add_subtitle)
	_ports.mission_audio.end_mission()


func _wrap_text(text: String, width: int) -> Array[String]:
	var lines: Array[String] = []
	lines.assign(_ports.painter.font.wrap_text(text, width))
	return lines


func _restart() -> void:
	_ports.navigator.go_to(SceneNames.GAME, MissionParams.to_params(mission_id))


func _abandon() -> void:
	_ports.navigator.go_to(SceneNames.GALAXY)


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
	_ports.sounds.click()
	_sync_mapper()


## Zeigerart für den Mauszeiger.
func cursor() -> StringName:
	if pause_menu.is_open or has_ended() or _ports.input.x >= Layout.VIEW_W:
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
			settings.step_game_speed(1)
			_ports.sounds.click()
		&"speed_down":
			settings.step_game_speed(-1)
			_ports.sounds.click()


# ---------------------------------------------------------------- Zeitablauf

## Einen Frame vorrücken (`dt` in Sekunden Echtzeit).
func update(dt: float) -> void:
	if is_halted():
		if pause_menu.is_open:
			pause_menu.update(dt)
		_ports.mission_audio.update()
		return
	controller.update(dt)
	var ticks := _loop.advance(dt, settings.game_speed)
	var simulated := session.run_ticks(ticks)
	_ports.world_view.advance(simulated)
	_ports.mission_audio.update()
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
		_ports.progress.conquer(mission_id, rating)
	_ports.navigator.go_to(SceneNames.DEBRIEF, DebriefParams.new(mission_id, won, stats, rating, world.time, loss_reason).to_dict())


# ---------------------------------------------------------------- Sim-Ereignisse

func _on_session_event(e: Dictionary, silent: bool) -> void:
	_ports.world_view.handle_event(e)
	if not silent:
		_ports.mission_audio.on_event(e)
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
				_ports.mission_audio.announce(VoiceLines.CANNOT_PLACE)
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
