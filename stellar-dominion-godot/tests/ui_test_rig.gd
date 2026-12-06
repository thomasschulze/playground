class_name UiTestRig
extends RefCounted
## Gemeinsamer Aufbau für UI-Tests: flache Testwelt, Kamera, Auswahl, Controller und ein Klang-Rekorder.


## Zeichnet alle Klangaufrufe als Namen auf (wie die Proxy-Attrappe im JS-Test). Die drei Ports teilen sich ein Protokoll:
## `ui` (Bedienklänge), `music` (Musik als `music:<Titel>`), `announcer` (Ansagen als `voice:<Zeile>`, Einzelklänge als `sfx:<Name>`);
## `mission` (Einsatzklang) zählt nur Lebenszyklus und Ereignisse.
class RecordingAudio:
	extends RefCounted
	var sounds: Array[String] = []
	var ui: RecordingSounds = RecordingSounds.new(sounds)
	var music: RecordingMusic = RecordingMusic.new(sounds)
	var mission: RecordingMission = RecordingMission.new()
	var announcer: RecordingAnnouncer = RecordingAnnouncer.new(sounds)


class RecordingSounds:
	extends UiSounds
	var _log: Array[String]

	func _init(log: Array[String]) -> void:
		_log = log

	func select() -> void:
		_log.append("select")

	func click() -> void:
		_log.append("click")

	func hover() -> void:
		_log.append("hover")

	func confirm() -> void:
		_log.append("confirm")

	func error() -> void:
		_log.append("error")

	func typing() -> void:
		_log.append("typing")

	func ack_move() -> void:
		_log.append("ack_move")

	func ack_attack() -> void:
		_log.append("ack_attack")


class RecordingMusic:
	extends MusicPort
	var _log: Array[String]

	func _init(log: Array[String]) -> void:
		_log = log

	func play(track: String, _fade: float = 1.5) -> void:
		_log.append("music:" + track)

	func stop(_fade: float = 1.0) -> void:
		_log.append("music_stop")


class RecordingMission:
	extends MissionAudioPort
	var events: Array[Dictionary] = []
	var begun: int = 0
	var ended: int = 0

	func begin_mission(_player: int, _get_view_tiles: Callable) -> void:
		begun += 1

	func on_event(event: Dictionary) -> void:
		events.append(event)

	func end_mission() -> void:
		ended += 1


class RecordingAnnouncer:
	extends Announcer
	var _log: Array[String]

	func _init(log: Array[String]) -> void:
		_log = log

	func announce(line: String) -> void:
		_log.append("voice:" + line)

	func play_effect(sfx_name: String, _volume: float = 1.0) -> void:
		_log.append("sfx:" + sfx_name)


## Sim-Attrappe, deren Entfaltbarkeit sich steuern lässt.
class DeployApi:
	extends SimulationApi
	var deployable := true

	func can_deploy(_unit_id: int) -> bool:
		return deployable


var world: SimWorld
var api: DeployApi
var camera: Camera
var selection: Selection
var audio: RecordingAudio = RecordingAudio.new()
var ports: GameScreenPorts
var settings: SettingsPort = SettingsPort.new()
var input: InputState = InputState.new()
var issued: Array[Dictionary] = []
var controller: GameController


func _init(map_size: int = 64) -> void:
	world = SimHelpers.create_test_world(10000.0, map_size, map_size)
	api = DeployApi.new(world)
	camera = Camera.new(map_size, map_size, Layout.VIEW_W, Layout.VIEW_H)
	selection = Selection.new(api, 0)
	ports = GameScreenPorts.new()
	ports.sounds = audio.ui
	ports.mission_audio = audio.mission
	ports.announcer = audio.announcer
	ports.settings = settings
	ports.input = input
	var sink := issued
	controller = new_controller(func(cmd: Dictionary) -> bool:
		sink.append(cmd)
		return true)


## Ein Modus-Kontext auf Welt, Auswahl und den Klang-Rekordern; Befehle gehen an `issue_command`.
func new_context(issue_command: Callable) -> ModeContext:
	return ModeContext.new(api, 0, selection, audio.ui, audio.announcer, issue_command)


## Ein weiterer Controller auf derselben Kamera/Auswahl, dessen Befehle an `issue_command` gehen.
func new_controller(issue_command: Callable) -> GameController:
	return GameController.new(camera, selection, ports, issue_command)


## Spiel-Hotkey (`UiActions.*`, ohne Kontrollgruppen) an den Controller.
func hotkey(action: StringName, ctrl: bool = false, shift: bool = false) -> bool:
	var ev := UiInputEvent.hotkey(action)
	ev.ctrl = ctrl
	ev.shift = shift
	return controller.handle(ev)


## Kontrollgruppen-Hotkey `n` (mit Strg oder Umschalt: Gruppe speichern).
func group(n: int, ctrl: bool = false, shift: bool = false) -> bool:
	var ev := UiInputEvent.hotkey(UiActions.GROUP, n)
	ev.ctrl = ctrl
	ev.shift = shift
	return controller.handle(ev)


## Zeigt auf einen Tile-Punkt (Kamera bei 0/0): setzt den Zeiger in Bildschirmpixeln.
func point_at_tile(tx: float, ty: float) -> void:
	var p := camera.tile_to_screen(tx, ty)
	input.move_to(p, InputState.PointerType.MOUSE)


func click_at_tile(tx: float, ty: float, button: UiInputEvent.ButtonId = UiInputEvent.ButtonId.LEFT) -> void:
	var p := camera.tile_to_screen(tx, ty)
	point_at_tile(tx, ty)
	controller.update(0.0)
	controller.handle(UiInputEvent.pointer(UiInputEvent.Kind.POINTER_DOWN, p.x, p.y, button))
	controller.handle(UiInputEvent.pointer(UiInputEvent.Kind.POINTER_UP, p.x, p.y, button))
