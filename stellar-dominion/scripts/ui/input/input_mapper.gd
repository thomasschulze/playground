class_name InputMapper
extends RefCounted
## Übersetzt Godot-`InputEvent`s (Maus, Tasten, Touch) in `UiInputEvent`s und verteilt sie an die gebundene Szene
## (Port von ui/input/InputRouter.js, ohne Node und ohne Browser-Listener). Die App ruft aus `_input(event)`
## `handle_input(event)` auf und pro Frame `update(delta)` (für Langdrücken).
##
## Koordinaten: Ereignispositionen müssen in Spielpixeln (640x360) vorliegen. Bei `stretch/mode = "viewport"` ist das
## bereits der Fall; sonst `position_scale` / `position_offset` setzen.
##
## Tasten laufen über die Input-Actions aus project.godot (`UiActions`: stop, attack_move, deploy, home_base, last_alert,
## menu, pause, help, speed_up, speed_down, scroll_*, group_0..9); Umbelegungen wirken ohne Codeänderung. Die Action steht
## im Ereignis (`UiInputEvent.action`), daneben der Godot-Tastencode für die feste Menübedienung.
##
## Anbindung: Eine Szene bindet sich mit `bind_game` (Spielsteuerung, Szenentasten an) oder `bind_menu` (nur Vorab-Handler,
## Buchstaben erreichen Textfelder) und löst sich mit `unbind`; jede dieser Aufrufe setzt Empfänger, Vorab-Handler, Szenentasten,
## und Sperren in einem Schritt. Gesperrt wird nur mit Besitzer (`set_blocked`), damit sich Überblendung, Missionsende und Pause
## nicht überschreiben.

## Szenenweite Tastenaktionen (Signal `scene_key`).
enum SceneKey { MENU, PAUSE, HELP, SPEED_UP, SPEED_DOWN }

## Wird bei jeder Szenentaste gemeldet, solange die Szene sie mit `bind_game` eingeschaltet hat.
signal scene_key(key: SceneKey)

## Wie weit eine Sperre reicht.
enum BlockScope {
	## Nichts kommt durch (Überblendung, Missionsende)
	ALL,
	## Nur die Spielsteuerung ruht (Vorab-Handler und Empfänger); die Szenentasten wirken weiter, damit P die Pause beenden kann
	GAME,
}

## Sperrbesitzer: die Überblendung des `SceneManager`, der Missionsabschluss und die Pause des Spielmodells.
const BLOCK_TRANSITION := &"transition"
const BLOCK_MISSION_END := &"mission_end"
const BLOCK_PAUSE := &"pause"

## Hotkey-Aktion → Szenentaste.
const SCENE_KEYS := {
	UiActions.MENU: SceneKey.MENU,
	UiActions.PAUSE: SceneKey.PAUSE,
	UiActions.HELP: SceneKey.HELP,
	UiActions.SPEED_UP: SceneKey.SPEED_UP,
	UiActions.SPEED_DOWN: SceneKey.SPEED_DOWN,
}

## Eingabezustand (Zeiger, gehaltene Tasten) für die Spielsteuerung.
var state: InputState
var position_scale: Vector2 = Vector2.ONE
var position_offset: Vector2 = Vector2.ZERO
## Zeitquelle in Sekunden (für Doppelklick); in Tests ersetzbar.
var clock: Callable:
	get:
		return _clicks.clock
	set(value):
		_clicks.clock = value

var _receiver: InputReceiver = null
## `(ev: UiInputEvent) -> bool`: Vorab-Handler (Menü, Seitenleiste), true = verbraucht
var _pre_handler: Callable
var _scene_keys_enabled: bool = false
var _blockers: Dictionary[StringName, BlockScope] = {} ## Besitzer → Reichweite der Sperre
var _clicks: ClickTracker = ClickTracker.new()
var _touch: TouchGestures


## `input_state`: geteilter Zeigerzustand (Standard: ein eigener).
func _init(input_state: InputState = null) -> void:
	state = input_state if input_state != null else InputState.new()
	_touch = TouchGestures.new(state, _clicks, _emit)


# ---------------------------------------------------------------- Anbindung

## Bindet eine Spielszene: `receiver` bekommt die Spielfeld-Ereignisse (darf fehlen), `pre_handler` `(ev) -> bool` sieht sie
## zuerst; Szenentasten (`scene_key`) sind an.
func bind_game(receiver: InputReceiver, pre_handler: Callable = Callable()) -> void:
	_rebind(receiver, pre_handler, true)


## Bindet eine Menüszene: nur `handler` `(ev) -> bool` bekommt Ereignisse, Szenentasten sind aus (Buchstaben für Textfelder).
func bind_menu(handler: Callable) -> void:
	_rebind(null, handler, false)


## Löst die aktuelle Szene: kein Empfänger, kein Vorab-Handler, keine Szenentasten, Szenensperren (auch die Pause) aufgehoben.
func unbind() -> void:
	_rebind(null, Callable(), false)


func _rebind(receiver: InputReceiver, pre_handler: Callable, scene_keys: bool) -> void:
	_receiver = receiver
	_pre_handler = pre_handler
	_scene_keys_enabled = scene_keys
	var transition_scope: BlockScope = _blockers.get(BLOCK_TRANSITION, BlockScope.ALL)
	var transition := _blockers.has(BLOCK_TRANSITION)
	_blockers.clear()
	if transition:
		_blockers[BLOCK_TRANSITION] = transition_scope # gehört dem SceneManager, nicht der Szene


## Sperrt oder entsperrt die Eingabe für einen Besitzer (`BLOCK_*`); gesperrt ist, solange irgendein Besitzer sperrt. `scope`:
## `ALL` lässt nichts durch, `GAME` lässt die Szenentasten durch (Pause).
func set_blocked(source: StringName, on: bool, scope: BlockScope = BlockScope.ALL) -> void:
	if on:
		_blockers[source] = scope
	else:
		_blockers.erase(source)


## Lässt eine Sperre gar nichts durch (`BlockScope.ALL`: Überblendung, Missionsende)? Die Pause allein zählt nicht (`is_game_blocked`).
func is_fully_blocked() -> bool:
	return _blockers.values().has(BlockScope.ALL)


## Ruht die Spielsteuerung (jede Sperre, auch die Pause)?
func is_game_blocked() -> bool:
	return not _blockers.is_empty()


# ---------------------------------------------------------------- Einstieg

## Verarbeitet ein Godot-`InputEvent`; liefert true, wenn das Spiel es verbraucht hat.
func handle_input(event: InputEvent) -> bool:
	if event is InputEventMouseButton:
		return _mouse_button(event as InputEventMouseButton)
	if event is InputEventMouseMotion:
		return _mouse_motion(event as InputEventMouseMotion)
	if event is InputEventKey:
		return _key(event as InputEventKey)
	if event is InputEventScreenTouch:
		var t := event as InputEventScreenTouch
		if t.pressed:
			return _touch.touch_down(t.index, _to_game(t.position))
		return _touch.touch_up(t.index, false)
	if event is InputEventScreenDrag:
		var d := event as InputEventScreenDrag
		return _touch.touch_move(d.index, _to_game(d.position))
	return false


## Pro Frame aufrufen (Langdrücken per Touch).
func update(delta: float) -> void:
	_touch.update(delta)


## Touch abgebrochen (z. B. Systemgeste).
func on_touch_cancelled(index: int) -> void:
	_touch.touch_up(index, true)


## Fenster verliert den Fokus: gehaltene Tasten loslassen.
func on_focus_lost() -> void:
	state.clear_held()


## Zeiger hat das Spielfenster verlassen (Kantenscrollen endet).
func on_pointer_left() -> void:
	state.leave_window()


func _to_game(p: Vector2) -> Vector2:
	return p * position_scale + position_offset


## Verteilt ein Ereignis in der Reihenfolge der Spielszene: Szenentasten, (bei ruhender Spielsteuerung Schluss), Vorab-Handler, Empfänger.
func _emit(ev: UiInputEvent) -> bool:
	if is_fully_blocked():
		return false
	if ev.kind == UiInputEvent.Kind.KEY_DOWN and _scene_keys_enabled and _scene_key(ev):
		return true
	if is_game_blocked():
		return false
	if _pre_handler.is_valid() and bool(_pre_handler.call(ev)):
		return true
	return _receiver != null and _receiver.handle(ev)


## Szenenweite Hotkeys (Menü, Pause, Tempo, Hilfe). Esc bricht zuerst einen Spielmodus ab, erst dann öffnet es das Menü.
func _scene_key(ev: UiInputEvent) -> bool:
	if not SCENE_KEYS.has(ev.action):
		return false
	var key: SceneKey = SCENE_KEYS[ev.action]
	if key == SceneKey.MENU and _receiver != null and _receiver.handle(ev):
		return true
	scene_key.emit(key)
	return true


# ---------------------------------------------------------------- Maus

func _mouse_button(e: InputEventMouseButton) -> bool:
	# Aus Touch emulierte Mausereignisse: Touch wird separat behandelt.
	if e.device == InputEvent.DEVICE_ID_EMULATION:
		return false
	var p := _track_mouse(e.position, e.shift_pressed)
	if e.button_index == MOUSE_BUTTON_WHEEL_UP or e.button_index == MOUSE_BUTTON_WHEEL_DOWN:
		if not e.pressed:
			return false
		return _emit(UiInputEvent.wheel(p.x, p.y, 1 if e.button_index == MOUSE_BUTTON_WHEEL_DOWN else -1))
	if e.button_index != MOUSE_BUTTON_LEFT and e.button_index != MOUSE_BUTTON_RIGHT and e.button_index != MOUSE_BUTTON_MIDDLE:
		return false
	var button := _button_of(e.button_index)
	var kind := UiInputEvent.Kind.POINTER_DOWN if e.pressed else UiInputEvent.Kind.POINTER_UP
	if e.pressed:
		state.set_button(button, true)
		_clicks.begin_press(p)
	elif not state.is_button_down(button):
		return false
	else:
		state.set_button(button, false)
	var ev := UiInputEvent.pointer(kind, p.x, p.y, button)
	ev.ctrl = e.ctrl_pressed or e.meta_pressed
	ev.shift = e.shift_pressed
	var consumed := _emit(ev)
	if not e.pressed:
		if button == UiInputEvent.ButtonId.LEFT and _clicks.register_click(p):
			_emit(UiInputEvent.pointer(UiInputEvent.Kind.DOUBLE_CLICK, p.x, p.y))
		_clicks.end_press()
	return consumed


static func _button_of(godot_button: MouseButton) -> UiInputEvent.ButtonId:
	match godot_button:
		MOUSE_BUTTON_RIGHT: return UiInputEvent.ButtonId.RIGHT
		MOUSE_BUTTON_MIDDLE: return UiInputEvent.ButtonId.MIDDLE
	return UiInputEvent.ButtonId.LEFT


func _mouse_motion(e: InputEventMouseMotion) -> bool:
	if e.device == InputEvent.DEVICE_ID_EMULATION:
		return false
	var p := _track_mouse(e.position, e.shift_pressed)
	var ev := UiInputEvent.pointer(UiInputEvent.Kind.POINTER_MOVE, p.x, p.y)
	ev.ctrl = e.ctrl_pressed or e.meta_pressed
	ev.shift = e.shift_pressed
	return _emit(ev)


## Rechnet die Mausposition in Spielpixel um und führt Zeigerzustand und Umschalt nach.
func _track_mouse(position: Vector2, shift_pressed: bool) -> Vector2:
	var p := _to_game(position)
	state.move_to(p, InputState.PointerType.MOUSE)
	state.set_shift(shift_pressed)
	return p


# ---------------------------------------------------------------- Tastatur

## Spiel-Hotkey einer Taste (Name der Input-Action, Kontrollgruppen als `group_N`) oder leer.
func action_for(e: InputEventKey) -> StringName:
	for action in UiActions.HOTKEYS:
		if InputMap.has_action(action) and e.is_action(action):
			return action
	for action in UiActions.GROUP_ACTIONS:
		if InputMap.has_action(action) and e.is_action(action):
			return action
	return &""


func _key(e: InputEventKey) -> bool:
	if e.echo:
		return false
	var keycode: Key = e.physical_keycode if e.physical_keycode != KEY_NONE else e.keycode
	if keycode == KEY_NONE:
		return false
	var action := action_for(e)
	var ev := UiInputEvent.key_event(UiInputEvent.Kind.KEY_DOWN if e.pressed else UiInputEvent.Kind.KEY_UP, keycode,
			char(e.unicode) if e.unicode > 0 else "")
	var group := UiActions.GROUP_ACTIONS.find(action)
	ev.action = UiActions.GROUP if group >= 0 else action
	ev.index = maxi(group, 0)
	ev.ctrl = e.ctrl_pressed or e.meta_pressed
	ev.shift = e.shift_pressed
	ev.x = state.x
	ev.y = state.y
	if keycode == KEY_SHIFT:
		state.set_shift(e.pressed)
	if action != &"":
		state.set_action_held(action, e.pressed)
	return _emit(ev)
