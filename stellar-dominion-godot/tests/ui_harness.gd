class_name UiHarness
extends RefCounted
## Test-Aufbau der echten Oberfläche ohne Fenster: Szenenmanager, Eingabeübersetzer, Dienste mit Klang-Rekorder und
## Einstellungen/Fortschritt in Testdateien. Eingaben laufen als echte `InputEvent`s durch `InputMapper.handle_input`.

const SETTINGS_PATH := "user://test_harness_settings.cfg"
const PROGRESS_PATH := "user://test_harness_progress.cfg"

## Godot-Taste zu JS-Tastencode (nur die in den Tests benutzten)
const KEYS := {
	"KeyS": KEY_S, "KeyA": KEY_A, "KeyD": KEY_D, "KeyH": KEY_H, "KeyP": KEY_P, "Space": KEY_SPACE, "Escape": KEY_ESCAPE,
	"Home": KEY_HOME, "Minus": KEY_MINUS, "Equal": KEY_EQUAL, "NumpadAdd": KEY_KP_ADD, "NumpadSubtract": KEY_KP_SUBTRACT,
	"ArrowRight": KEY_RIGHT, "ArrowLeft": KEY_LEFT, "ArrowUp": KEY_UP, "ArrowDown": KEY_DOWN, "Enter": KEY_ENTER,
	"Digit1": KEY_1, "Digit2": KEY_2, "Digit3": KEY_3, "Digit4": KEY_4, "Digit5": KEY_5, "Digit6": KEY_6, "Digit7": KEY_7,
	"Digit8": KEY_8, "Digit9": KEY_9, "F1": KEY_F1, "Backspace": KEY_BACKSPACE,
}

var audio: UiTestRig.RecordingAudio = UiTestRig.RecordingAudio.new()
var settings: Settings
var progress: CampaignProgress
var services: Services
var mapper: InputMapper
var scenes: SceneManager
var host: Node2D


## `start_gate`: zeigt der Titel zuerst „Taste drücken“?
func _init(tree: SceneTree, start_gate: bool = false) -> void:
	DirAccess.remove_absolute(ProjectSettings.globalize_path(SETTINGS_PATH))
	DirAccess.remove_absolute(ProjectSettings.globalize_path(PROGRESS_PATH))
	settings = Settings.new(SETTINGS_PATH)
	var ids: Array[int] = []
	for m: Dictionary in MissionDefs.MISSIONS:
		ids.append(int(m["id"]))
	progress = CampaignProgress.new(ids, PROGRESS_PATH)
	var input := InputState.new()
	mapper = InputMapper.new(null, input)
	host = Node2D.new()
	tree.root.add_child(host)
	scenes = SceneManager.new(host, mapper, _build_scene)
	services = Services.create(audio.ui, audio.music, audio.mission, settings, progress, scenes, input, start_gate, true)


func _build_scene(scene_name: StringName, params: Dictionary) -> UiScene:
	return SceneFactory.create(scene_name, params, services)


## Räumt auf (Szenenknoten freigeben, Testdateien löschen).
func dispose() -> void:
	if scenes.current != null:
		scenes.current.exit()
	host.free()
	DirAccess.remove_absolute(ProjectSettings.globalize_path(SETTINGS_PATH))
	DirAccess.remove_absolute(ProjectSettings.globalize_path(PROGRESS_PATH))


func start(scene_name: StringName, params: Dictionary = {}) -> UiScene:
	scenes.go_to_immediately(scene_name, params)
	return scenes.current


func scene() -> UiScene:
	return scenes.current


func scene_name() -> StringName:
	return scenes.current_name


## Rückt die Zeit vor (Eingabeübersetzer und Szene), in Schritten zu 1/60 s. Der Szenenwechsel läuft über die Abblendung.
func frames(count: int, dt: float = 1.0 / 60.0) -> void:
	for i in count:
		mapper.update(dt)
		scenes.update(dt)


## Wartet, bis die Abblendung eines Szenenwechsels durch ist.
func settle() -> void:
	var guard := 0
	while scenes.is_transitioning() and guard < 200:
		frames(1)
		guard += 1


# ---------------------------------------------------------------- Eingaben (echte InputEvents)

func move_to(x: float, y: float) -> void:
	var e := InputEventMouseMotion.new()
	e.position = Vector2(x, y)
	mapper.handle_input(e)


func click(x: float, y: float, button: MouseButton = MOUSE_BUTTON_LEFT, shift: bool = false) -> void:
	move_to(x, y)
	for pressed in [true, false]:
		var e := InputEventMouseButton.new()
		e.position = Vector2(x, y)
		e.button_index = button
		e.pressed = pressed
		e.shift_pressed = shift
		mapper.handle_input(e)


func drag(x0: float, y0: float, x1: float, y1: float) -> void:
	move_to(x0, y0)
	var down := InputEventMouseButton.new()
	down.position = Vector2(x0, y0)
	down.button_index = MOUSE_BUTTON_LEFT
	down.pressed = true
	mapper.handle_input(down)
	for i in range(1, 9):
		move_to(x0 + (x1 - x0) * i / 8.0, y0 + (y1 - y0) * i / 8.0)
	var up := InputEventMouseButton.new()
	up.position = Vector2(x1, y1)
	up.button_index = MOUSE_BUTTON_LEFT
	up.pressed = false
	mapper.handle_input(up)


func wheel(x: float, y: float, down: bool) -> void:
	move_to(x, y)
	var e := InputEventMouseButton.new()
	e.position = Vector2(x, y)
	e.button_index = MOUSE_BUTTON_WHEEL_DOWN if down else MOUSE_BUTTON_WHEEL_UP
	e.pressed = true
	mapper.handle_input(e)


## Taste drücken und loslassen (`code`: JS-Tastencode, z. B. "KeyS").
func key(code: String, ctrl: bool = false, shift: bool = false) -> bool:
	var consumed := false
	for pressed in [true, false]:
		var e := InputEventKey.new()
		e.physical_keycode = KEYS[code]
		e.keycode = KEYS[code]
		e.pressed = pressed
		e.ctrl_pressed = ctrl
		e.shift_pressed = shift
		consumed = mapper.handle_input(e) or consumed
	return consumed


## Zeichen tippen (Textfelder): Taste mit Unicode.
func type_text(text: String) -> void:
	for ch in text:
		var e := InputEventKey.new()
		var upper := ch.to_upper()
		e.physical_keycode = upper.unicode_at(0) as Key
		e.keycode = e.physical_keycode
		e.unicode = ch.unicode_at(0)
		e.pressed = true
		mapper.handle_input(e)
		e.pressed = false
		mapper.handle_input(e)


## Klickt die Mitte eines Widgets der aktiven Szene (über den Eingabeübersetzer).
func click_widget(widget: UiWidget) -> void:
	click(widget.x + widget.w / 2.0, widget.y + widget.h / 2.0)


## Sucht einen sichtbaren Knopf nach Beschriftung in einer Widget-Gruppe.
static func find_button(group: WidgetGroup, label: String) -> UiButton:
	for w in group.visible_widgets():
		if w is UiButton and (w as UiButton).label == label:
			return w as UiButton
	return null
