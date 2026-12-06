class_name InputMapper
extends RefCounted
## Übersetzt Godot-`InputEvent`s (Maus, Tasten, Touch) in die Spielereignisse des `InputReceiver` (`GameController`)
## (Port von ui/input/InputRouter.js, ohne Node und ohne Browser-Listener). Die Szene ruft aus `_input(event)`
## `handle_input(event)` auf und pro Frame `update(delta)` (für Langdrücken).
##
## Koordinaten: Ereignispositionen müssen in Spielpixeln (640x360) vorliegen. Bei `stretch/mode = "viewport"` ist das
## bereits der Fall; sonst `position_scale` / `position_offset` setzen.
##
## Ereignisschema (Dictionary, siehe `make_event`):
##   kind: "pointerdown" | "pointermove" | "pointerup" | "dblclick" | "wheel" | "keydown" | "keyup" | "pan" | "cancel"
##   x, y, button (0 links, 1 Mitte, 2 rechts), key, code (JS-Tastencode: KeyS, Digit1, ArrowLeft, Space …),
##   ctrl, shift, alt, deltaY, dx, dy, pointerType
##
## Tasten laufen über die Input-Actions aus project.godot (stop, attack_move, deploy, home_base, last_alert, speed_up,
## speed_down, pause, menu, scroll_*, group_1..9), damit Umbelegungen wirken. Zusätzlich bleiben die Alternativen des
## JS-Originals: Pos1, F1, Ziffer 0, `=`/`]` (schneller), `-`/`/` (langsamer).

## Szenenweite Tastenaktionen (Signal `scene_key`): menu, pause, help, speed_up, speed_down.
signal scene_key(action: StringName)

const DOUBLE_CLICK_TIME := 0.35
const DOUBLE_CLICK_DIST := 6.0
const LONG_PRESS_TIME := 0.55
const TOUCH_SLOP := 10.0

## Action → JS-Tastencode, wie ihn der Controller kennt.
const ACTION_CODES := {
	&"stop": "KeyS",
	&"attack_move": "KeyA",
	&"deploy": "KeyD",
	&"home_base": "KeyH",
	&"last_alert": "Space",
	&"menu": "Escape",
	&"pause": "KeyP",
	&"speed_up": "NumpadAdd",
	&"speed_down": "NumpadSubtract",
	&"scroll_left": "ArrowLeft",
	&"scroll_right": "ArrowRight",
	&"scroll_up": "ArrowUp",
	&"scroll_down": "ArrowDown",
	&"group_1": "Digit1", &"group_2": "Digit2", &"group_3": "Digit3", &"group_4": "Digit4", &"group_5": "Digit5",
	&"group_6": "Digit6", &"group_7": "Digit7", &"group_8": "Digit8", &"group_9": "Digit9",
}

## Tasten ohne Action → JS-Code.
const KEY_CODES := {
	KEY_HOME: "Home",
	KEY_F1: "F1",
	KEY_0: "Digit0",
	KEY_EQUAL: "Equal",
	KEY_BRACKETRIGHT: "BracketRight",
	KEY_MINUS: "Minus",
	KEY_SLASH: "Slash",
	KEY_KP_ADD: "NumpadAdd",
	KEY_KP_SUBTRACT: "NumpadSubtract",
	KEY_UP: "ArrowUp",
	KEY_DOWN: "ArrowDown",
	KEY_LEFT: "ArrowLeft",
	KEY_RIGHT: "ArrowRight",
	KEY_SPACE: "Space",
	KEY_ESCAPE: "Escape",
	KEY_TAB: "Tab",
	KEY_ENTER: "Enter",
	KEY_KP_ENTER: "NumpadEnter",
	KEY_BACKSPACE: "Backspace",
}

## Eingabezustand (Zeiger, gehaltene Tasten) für den Controller.
var state: InputState
## Empfänger der Spielfeld-Ereignisse, im Spiel der `GameController` (darf fehlen: dann nur Zustand und Signale).
var controller: InputReceiver
## Optionaler Vorab-Handler (z. B. Seitenleiste): `(ev: Dictionary) -> bool`, true = verbraucht.
var pre_handler: Callable
## Zeitquelle in Sekunden (für Doppelklick); in Tests ersetzbar.
var clock: Callable = _default_clock
## Alles ignorieren (Missionsende).
var blocked: bool = false
## Szenenweite Tasten (Menü, Pause, Tempo, Hilfe) als `scene_key` melden. Menüs schalten das ab, damit Buchstaben
## in Textfeldern ankommen.
var scene_keys_enabled: bool = true
## Spiel pausiert: nur szenenweite Tasten wirken.
var paused: bool = false
var position_scale: Vector2 = Vector2.ONE
var position_offset: Vector2 = Vector2.ZERO

var _last_click_t: float = -1.0
var _last_click_pos: Vector2 = Vector2.ZERO
var _down_at: Variant = null ## Vector2 oder null
var _touches: Dictionary = {} ## Index → {x, y, sx, sy}
var _long_press_left: float = -1.0
var _long_press_pos: Vector2 = Vector2.ZERO
var _panning: bool = false


## `receiver`: Empfänger der Spielfeld-Ereignisse; `input_state`: geteilter Zeigerzustand (Standard: ein eigener).
func _init(receiver: InputReceiver = null, input_state: InputState = null) -> void:
	controller = receiver
	state = input_state if input_state != null else InputState.new()


## Vollständiges Ereignis mit Standardwerten.
static func make_event(kind: String, fields: Dictionary = {}) -> Dictionary:
	var ev := {
		"kind": kind, "x": 0.0, "y": 0.0, "button": 0, "key": "", "code": "", "ctrl": false, "shift": false,
		"alt": false, "deltaY": 0, "dx": 0.0, "dy": 0.0, "pointerType": "mouse",
	}
	ev.merge(fields, true)
	return ev


static func _default_clock() -> float:
	return Time.get_ticks_msec() / 1000.0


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
			return _touch_down(t.index, _to_game(t.position))
		return _touch_up(t.index, false)
	if event is InputEventScreenDrag:
		var d := event as InputEventScreenDrag
		return _touch_move(d.index, _to_game(d.position))
	return false


## Pro Frame aufrufen: Langdrücken (Touch) löst nach `LONG_PRESS_TIME` einen Rechtsklick aus.
func update(delta: float) -> void:
	if _long_press_left < 0.0:
		return
	_long_press_left -= delta
	if _long_press_left <= 0.0:
		_long_press_left = -1.0
		var p := _long_press_pos
		_emit(make_event("cancel", { "x": p.x, "y": p.y, "pointerType": "touch" }))
		_emit(make_event("pointerdown", { "x": p.x, "y": p.y, "button": 2, "pointerType": "touch" }))
		_emit(make_event("pointerup", { "x": p.x, "y": p.y, "button": 2, "pointerType": "touch" }))
		_down_at = null


## Fenster verliert den Fokus: gehaltene Tasten und Tasten loslassen.
func on_focus_lost() -> void:
	state.clear_held()


## Zeiger hat das Spielfenster verlassen (Kantenscrollen endet).
func on_pointer_left() -> void:
	state.inside = false


func _to_game(p: Vector2) -> Vector2:
	return p * position_scale + position_offset


# ---------------------------------------------------------------- Zustand und Weiterleitung

func _update_pointer(p: Vector2, type: String) -> void:
	state.x = p.x
	state.y = p.y
	state.type = type
	state.inside = p.x >= 0.0 and p.y >= 0.0 and p.x < Const.SCREEN_W and p.y < Const.SCREEN_H


func _sync_shift(shift_pressed: bool) -> void:
	if shift_pressed:
		if not state.is_key_down("ShiftLeft") and not state.is_key_down("ShiftRight"):
			state.set_key("ShiftLeft", true)
	else:
		state.set_key("ShiftLeft", false)
		state.set_key("ShiftRight", false)


## Verteilt ein Ereignis in der Reihenfolge der Spielszene: Szenentasten, Pause, Vorab-Handler, Controller.
func _emit(ev: Dictionary) -> bool:
	if blocked:
		return false
	if ev["kind"] == "keydown" and scene_keys_enabled and _scene_key(ev):
		return true
	if paused:
		return false
	if pre_handler.is_valid() and bool(pre_handler.call(ev)):
		return true
	if controller == null:
		return false
	return controller.handle(ev)


## Szenenweite Hotkeys (Menü, Pause, Tempo, Hilfe).
func _scene_key(ev: Dictionary) -> bool:
	match String(ev["code"]):
		"Escape":
			if controller != null and controller.handle(ev):
				return true
			scene_key.emit(&"menu")
			return true
		"KeyP":
			scene_key.emit(&"pause")
			return true
		"F1":
			scene_key.emit(&"help")
			return true
		"Equal", "NumpadAdd", "BracketRight":
			scene_key.emit(&"speed_up")
			return true
		"Minus", "NumpadSubtract", "Slash":
			scene_key.emit(&"speed_down")
			return true
	return false


# ---------------------------------------------------------------- Maus

func _mouse_button(e: InputEventMouseButton) -> bool:
	# Aus Touch emulierte Mausereignisse: Touch wird separat behandelt.
	if e.device == InputEvent.DEVICE_ID_EMULATION:
		return false
	var p := _to_game(e.position)
	_update_pointer(p, "mouse")
	_sync_shift(e.shift_pressed)
	var mods := { "ctrl": e.ctrl_pressed or e.meta_pressed, "shift": e.shift_pressed, "alt": e.alt_pressed }
	match e.button_index:
		MOUSE_BUTTON_WHEEL_UP, MOUSE_BUTTON_WHEEL_DOWN:
			if not e.pressed:
				return false
			return _emit(make_event("wheel", { "x": p.x, "y": p.y, "deltaY": 1 if e.button_index == MOUSE_BUTTON_WHEEL_DOWN else -1 }))
		MOUSE_BUTTON_LEFT, MOUSE_BUTTON_RIGHT, MOUSE_BUTTON_MIDDLE:
			var button := _button_index(e.button_index)
			if e.pressed:
				state.buttons[button] = true
				_down_at = p
				return _emit(make_event("pointerdown", { "x": p.x, "y": p.y, "button": button }.merged(mods)))
			if not state.buttons.has(button):
				return false
			state.buttons.erase(button)
			var consumed := _emit(make_event("pointerup", { "x": p.x, "y": p.y, "button": button }.merged(mods)))
			if button == 0:
				_detect_double_click(p)
			_down_at = null
			return consumed
	return false


static func _button_index(godot_index: int) -> int:
	match godot_index:
		MOUSE_BUTTON_RIGHT: return 2
		MOUSE_BUTTON_MIDDLE: return 1
	return 0


func _mouse_motion(e: InputEventMouseMotion) -> bool:
	if e.device == InputEvent.DEVICE_ID_EMULATION:
		return false
	var p := _to_game(e.position)
	_update_pointer(p, "mouse")
	_sync_shift(e.shift_pressed)
	return _emit(make_event("pointermove", { "x": p.x, "y": p.y, "ctrl": e.ctrl_pressed or e.meta_pressed, "shift": e.shift_pressed }))


func _detect_double_click(p: Vector2) -> void:
	if _down_at != null and (_down_at as Vector2).distance_to(p) > DOUBLE_CLICK_DIST:
		return # war ein Ziehen
	var t: float = float(clock.call())
	if t - _last_click_t < DOUBLE_CLICK_TIME and _last_click_pos.distance_to(p) < DOUBLE_CLICK_DIST:
		_emit(make_event("dblclick", { "x": p.x, "y": p.y }))
		_last_click_t = -1.0
		_last_click_pos = Vector2.ZERO
	else:
		_last_click_t = t
		_last_click_pos = p


# ---------------------------------------------------------------- Touch

func _touch_down(index: int, p: Vector2) -> bool:
	_update_pointer(p, "touch")
	_touches[index] = { "x": p.x, "y": p.y, "sx": p.x, "sy": p.y }
	if _touches.size() == 1:
		_panning = false
		_emit(make_event("pointermove", { "x": p.x, "y": p.y, "pointerType": "touch" }))
		var consumed := _emit(make_event("pointerdown", { "x": p.x, "y": p.y, "button": 0, "pointerType": "touch" }))
		_down_at = p
		_long_press_left = LONG_PRESS_TIME
		_long_press_pos = p
		return consumed
	if _touches.size() == 2:
		_clear_long_press()
		if _down_at != null:
			_emit(make_event("cancel", { "x": p.x, "y": p.y, "pointerType": "touch" }))
		_down_at = null
		_panning = true
	return true


func _touch_move(index: int, p: Vector2) -> bool:
	if not _touches.has(index):
		return false
	_update_pointer(p, "touch")
	var t: Dictionary = _touches[index]
	var prev := _centroid()
	t["x"] = p.x
	t["y"] = p.y
	if _panning:
		var now := _centroid()
		return _emit(make_event("pan", { "x": now.x, "y": now.y, "dx": now.x - prev.x, "dy": now.y - prev.y, "pointerType": "touch" }))
	if Vector2(float(t["x"]) - float(t["sx"]), float(t["y"]) - float(t["sy"])).length() > TOUCH_SLOP:
		_clear_long_press()
	if _down_at != null:
		return _emit(make_event("pointermove", { "x": p.x, "y": p.y, "pointerType": "touch" }))
	return false


func _touch_up(index: int, cancelled: bool) -> bool:
	if not _touches.has(index):
		return false
	var t: Dictionary = _touches[index]
	_touches.erase(index)
	_clear_long_press()
	if _panning:
		if _touches.is_empty():
			_panning = false
		return true
	var consumed := false
	if _down_at != null:
		var p := Vector2(float(t["x"]), float(t["y"]))
		consumed = _emit(make_event("cancel" if cancelled else "pointerup", { "x": p.x, "y": p.y, "button": 0, "pointerType": "touch" }))
		if not cancelled:
			_detect_double_click(p)
		_down_at = null
	return consumed


## Touch abgebrochen (z. B. Systemgeste).
func on_touch_cancelled(index: int) -> void:
	_touch_up(index, true)


func _centroid() -> Vector2:
	var sum := Vector2.ZERO
	for t: Dictionary in _touches.values():
		sum += Vector2(float(t["x"]), float(t["y"]))
	return sum / maxf(1.0, float(_touches.size()))


func _clear_long_press() -> void:
	_long_press_left = -1.0


# ---------------------------------------------------------------- Tastatur

## JS-Tastencode einer Taste: erst über die Input-Actions, dann über die feste Tabelle.
func code_for(e: InputEventKey) -> String:
	for action: StringName in ACTION_CODES:
		if InputMap.has_action(action) and e.is_action(action):
			return ACTION_CODES[action]
	var kc: Key = e.physical_keycode if e.physical_keycode != KEY_NONE else e.keycode
	if kc >= KEY_A and kc <= KEY_Z:
		return "Key" + char(kc)
	if kc >= KEY_1 and kc <= KEY_9:
		return "Digit" + char(kc)
	if kc == KEY_SHIFT:
		return "ShiftRight" if e.location == KEY_LOCATION_RIGHT else "ShiftLeft"
	return KEY_CODES.get(kc, "")


func _key(e: InputEventKey) -> bool:
	if e.echo:
		return false
	var code := code_for(e)
	if code == "":
		return false
	state.set_key(code, e.pressed)
	var kind := "keydown" if e.pressed else "keyup"
	return _emit(make_event(kind, {
		"key": char(e.unicode) if e.unicode > 0 else "", "code": code, "ctrl": e.ctrl_pressed or e.meta_pressed,
		"shift": e.shift_pressed, "alt": e.alt_pressed, "x": state.x, "y": state.y,
	}))
