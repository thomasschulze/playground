class_name UiTestRig
extends RefCounted
## Gemeinsamer Aufbau für UI-Tests: flache Testwelt, Kamera, Auswahl, Controller und ein Klang-Rekorder.


## Zeichnet alle Klangaufrufe als Namen auf (wie die Proxy-Attrappe im JS-Test).
class RecordingAudio:
	extends UiAudioPort
	var sounds: Array[String] = []

	func ui_select() -> void:
		sounds.append("ui_select")

	func ui_click() -> void:
		sounds.append("ui_click")

	func ui_hover() -> void:
		sounds.append("ui_hover")

	func ui_confirm() -> void:
		sounds.append("ui_confirm")

	func ui_error() -> void:
		sounds.append("ui_error")

	func ui_ack_move() -> void:
		sounds.append("ui_ack_move")

	func ui_ack_attack() -> void:
		sounds.append("ui_ack_attack")

	func say_voice(key: String) -> void:
		sounds.append("voice:" + key)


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
var settings: SettingsPort = SettingsPort.new()
var input: InputState = InputState.new()
var issued: Array[Dictionary] = []
var controller: GameController


func _init(map_size: int = 64) -> void:
	world = SimHelpers.create_test_world(10000.0, map_size, map_size)
	api = DeployApi.new(world)
	camera = Camera.new(map_size, map_size, Layout.VIEW_W, Layout.VIEW_H)
	selection = Selection.new(api, 0)
	var sink := issued
	controller = GameController.new(api, 0, camera, selection, audio, settings, input, func(cmd: Dictionary) -> void: sink.append(cmd))


## Hotkey als Dictionary-Ereignis im JS-Schema.
func key(code: String, mods: Dictionary = {}) -> bool:
	return controller.handle(InputMapper.make_event("keydown", { "code": code }.merged(mods)))


## Zeigt auf einen Tile-Punkt (Kamera bei 0/0): setzt den Zeiger in Bildschirmpixeln.
func point_at_tile(tx: float, ty: float) -> void:
	var p := camera.tile_to_screen(tx, ty)
	input.x = p.x
	input.y = p.y
	input.inside = true


func click_at_tile(tx: float, ty: float, button: int = 0) -> void:
	var p := camera.tile_to_screen(tx, ty)
	point_at_tile(tx, ty)
	controller.update(0.0)
	controller.handle(InputMapper.make_event("pointerdown", { "x": p.x, "y": p.y, "button": button }))
	controller.handle(InputMapper.make_event("pointerup", { "x": p.x, "y": p.y, "button": button }))
