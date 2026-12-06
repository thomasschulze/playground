class_name GameScreenModel
extends RefCounted
## Komposition und Ablauf des Spielbildschirms ohne Zeichnen (Port der Logik von ui/scenes/GameScene.js): Kamera, Auswahl,
## Spielsteuerung, Seitenleiste, Nachrichtenprotokoll, Pausenmenü, Eingabebindung und Tempo/Pause der übergebenen Sim-Sitzung.
## Missionsende (`MissionEndTracker`) und Ereignisweiterleitung (`GameEventRouter`: Weltansicht → Klang → Szenenlogik, wie im JS)
## sind eigene Teile; `HudState` ist die schmale Sicht für die Einblendungen. Die Szene `GameScene` zeichnet nur; Tests treiben das
## Modell direkt (auch ohne Renderer).

const PLAYER := 0
## Sekunden zwischen Missionsende und Nachbesprechung
const END_DELAY := MissionEndTracker.END_DELAY

var mission_id: int
var mission: Dictionary
var session: GameSession
var world: SimView
var camera: Camera
var selection: Selection
var controller: GameController
var sidebar: Sidebar
var message_log: MessageLog
var pause_menu: PauseMenu
## Missionsende (Stand, Verlustgrund, Übergang zur Nachbesprechung)
var end_tracker: MissionEndTracker
## Einstellungen (Tempo für die Anzeige im HUD)
var settings: SettingsPort
## Hat die Taste P die Sim angehalten? (nur lesbar; `toggle_pause` ändert es)
var paused: bool:
	get:
		return _paused

var _paused := false
var _ports: GameScreenPorts
var _router: GameEventRouter
var _hud: HudState = HudState.new()
var _loop: GameLoop = GameLoop.new()
var _started: bool = false
var _mapper: InputMapper = null


## `game_session`: die bereits aufgebaute Sitzung (Sim-Welt und lokaler Spieler); ihre Erzeugung gehört der Szene bzw. dem Test,
## damit die Weltansicht um dieselbe Welt gebaut werden kann.
## Der Konstruktor verbindet nichts nach außen: Musik, Einsatzklang und Ereignisse beginnen erst mit `start()`.
func _init(game_ports: GameScreenPorts, game_session: GameSession) -> void:
	_ports = game_ports
	settings = game_ports.settings
	session = game_session
	mission = session.mission
	mission_id = int(mission["id"])
	world = session.view
	camera = session.create_camera()
	selection = session.create_selection()
	controller = GameController.new(camera, selection, game_ports, func(cmd: Dictionary) -> bool: return session.issue(cmd))
	sidebar = Sidebar.new(controller, camera, selection, game_ports)
	sidebar.menu_requested.connect(func() -> void: open_menu())
	message_log = MessageLog.new(game_ports.text.wrap_text)
	pause_menu = PauseMenu.new(game_ports.painter, game_ports.sounds, game_ports.settings, world)
	pause_menu.resume_requested.connect(close_menu)
	pause_menu.restart_requested.connect(_restart)
	pause_menu.abandon_requested.connect(_abandon)
	end_tracker = MissionEndTracker.new(session, game_ports.progress, game_ports.scenes)
	end_tracker.ended.connect(_on_mission_ended)
	_router = GameEventRouter.new(world, PLAYER, message_log, game_ports.world_view, game_ports.mission_audio, game_ports.announcer)
	_router.alert_raised.connect(_on_alert)
	_router.arrival_noted.connect(func(pos: Vector2) -> void: controller.note_alert(pos))
	_router.loss_reported.connect(end_tracker.note_loss_reason)


## Beginnt den Einsatz: Ereignisse der Sitzung, Untertitel, Einsatzklang und Biom-Musik. Gegenstück: `shutdown`.
func start() -> void:
	if _started:
		return
	_started = true
	session.event_dispatched.connect(_router.dispatch)
	_ports.mission_audio.line_spoken.connect(message_log.add_subtitle)
	_ports.mission_audio.begin_mission(PLAYER, camera.view_tiles)
	_ports.music.play(String(mission["biome"]))


## Beendet den Einsatz: löst alle Verbindungen und den Einsatzklang (mehrfach aufrufbar). Die Musik läuft bewusst weiter:
## Die nächste Szene (Nachbesprechung, Neustart) wählt sie beim Betreten selbst, ein Stopp würde denselben Titel neu starten.
func shutdown() -> void:
	if not _started:
		return
	_started = false
	if session.event_dispatched.is_connected(_router.dispatch):
		session.event_dispatched.disconnect(_router.dispatch)
	if _ports.mission_audio.line_spoken.is_connected(message_log.add_subtitle):
		_ports.mission_audio.line_spoken.disconnect(message_log.add_subtitle)
	_ports.mission_audio.end_mission()


func _restart() -> void:
	_ports.scenes.go_to(SceneNames.GAME, MissionParams.to_params(mission_id))


func _abandon() -> void:
	_ports.scenes.go_to(SceneNames.GALAXY)


# ---------------------------------------------------------------- Zustand

## Steht die Simulation still (Pausenmenü oder P)?
func is_halted() -> bool:
	return pause_menu.is_open or paused


func has_ended() -> bool:
	return end_tracker.has_ended()


func open_menu(start_page: PauseMenu.Page = PauseMenu.Page.MAIN) -> void:
	controller.reset_mode()
	pause_menu.open(start_page)
	_sync_mapper()


func close_menu() -> void:
	pause_menu.close()
	_sync_mapper()


func toggle_pause() -> void:
	_paused = not _paused
	_ports.sounds.click()
	_sync_mapper()


## Zeigerart für den Mauszeiger.
func cursor() -> UiCursors.Kind:
	if pause_menu.is_open or has_ended() or _ports.input.x >= Layout.VIEW_W:
		return UiCursors.Kind.DEFAULT
	return controller.cursor()


# ---------------------------------------------------------------- Eingabe

## Verbindet das Modell mit dem Eingabeübersetzer: Spielsteuerung, Szenentasten und Vorab-Handler (Menü, Seitenleiste).
func bind_input(mapper: InputMapper) -> void:
	_mapper = mapper
	mapper.bind_game(controller, pre_handle)
	if not mapper.scene_key.is_connected(on_scene_key):
		mapper.scene_key.connect(on_scene_key)
	_sync_mapper()


func unbind_input(mapper: InputMapper) -> void:
	if mapper.scene_key.is_connected(on_scene_key):
		mapper.scene_key.disconnect(on_scene_key)
	mapper.unbind()
	_mapper = null


func _sync_mapper() -> void:
	if _mapper == null:
		return
	_mapper.set_blocked(InputMapper.BLOCK_MISSION_END, has_ended())
	_mapper.set_blocked(InputMapper.BLOCK_PAUSE, paused and not pause_menu.is_open, InputMapper.BlockScope.GAME)


## Vorab-Handler des Übersetzers: offenes Menü verbraucht alles, sonst die Seitenleiste.
func pre_handle(ev: UiInputEvent) -> bool:
	if pause_menu.is_open:
		return pause_menu.handle(ev)
	return sidebar.handle(ev)


## Szenenweite Tasten (`InputMapper.SceneKey`).
func on_scene_key(key: InputMapper.SceneKey) -> void:
	if pause_menu.is_open:
		if key == InputMapper.SceneKey.MENU:
			pause_menu.escape()
		return
	match key:
		InputMapper.SceneKey.MENU:
			open_menu()
		InputMapper.SceneKey.PAUSE:
			toggle_pause()
		InputMapper.SceneKey.HELP:
			open_menu(PauseMenu.Page.HELP)
		InputMapper.SceneKey.SPEED_UP:
			settings.step_game_speed(1)
			_ports.sounds.click()
		InputMapper.SceneKey.SPEED_DOWN:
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
	end_tracker.update(dt)


## Führt `ticks` Sim-Schritte sofort aus (Debug und Tests), ohne Klang.
func fast_forward(ticks: int) -> void:
	session.fast_forward(ticks)


## Das Missionsende wurde erkannt: Modus abbrechen, Eingabe sperren.
func _on_mission_ended(_status: StringName) -> void:
	controller.reset_mode()
	_sync_mapper()


## Radar-Ping und Alarmposition (Leertaste springt dorthin).
func _on_alert(pos: Vector2) -> void:
	sidebar.ping(pos)
	controller.note_alert(pos)


# ---------------------------------------------------------------- Einblendungen

## Zustand für die Einblendungen im Spielfeld (`HudView`); wird bei jedem Abruf aus dem laufenden Spiel aufgefrischt.
func hud_state() -> HudState:
	_hud.mission = world.mission
	_hud.selected = selection.live_entities()
	_hud.show_pause = paused and not pause_menu.is_open
	_hud.game_speed = float(settings.game_speed)
	_hud.messages = message_log
	_hud.drag_rect = controller.drag_rect()
	_hud.end_status = end_tracker.status
	_hud.end_time = end_tracker.time
	return _hud
