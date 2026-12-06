class_name InputState
extends RefCounted
## Abfragbarer Eingabezustand (JS: `InputRouter.pointer` / `.keys`): Zeigerposition in Spielpixeln, gehaltene Maustasten,
## gehaltene Hotkey-Aktionen und Umschalt. Verbraucher (Spielsteuerung: Kantenscrollen, Pfeiltasten, Umschalt-Klick, Zeigerart des
## Mauszeigers) sehen nur die lesenden Eigenschaften und Abfragen (`x`, `y`, `inside`, `pointer_type`, `shift_down`, `is_button_down`,
## `is_action_held`, `position`); eine Zuweisung daran ist ein Parserfehler. Geschrieben wird nur über die Methoden `move_to`,
## `set_shift`, `leave_window`, `set_button`, `set_action_held`, `clear_held` – sie rufen der `InputMapper` und `TouchGestures` auf.

## Womit der Zeiger zuletzt bewegt wurde.
enum PointerType { MOUSE, TOUCH }

## Zeigerposition in Spielpixeln
var x: float:
	get:
		return _x
var y: float:
	get:
		return _y
## Zeiger liegt im Spielfenster
var inside: bool:
	get:
		return _inside
var pointer_type: PointerType:
	get:
		return _pointer_type
## Umschalt ist gehalten (Mausereignisse tragen den Zustand mit, Tastenereignisse ebenso)
var shift_down: bool:
	get:
		return _shift_down

var _x: float = 320.0
var _y: float = 180.0
var _inside: bool = false
var _pointer_type: PointerType = PointerType.MOUSE
var _shift_down: bool = false
var _buttons: Dictionary = {} ## UiInputEvent.ButtonId → true
var _held_actions: Dictionary = {} ## StringName → true


## Setzt die Zeigerposition; `inside` folgt dem Spielfenster.
func move_to(p: Vector2, type: PointerType) -> void:
	_x = p.x
	_y = p.y
	_pointer_type = type
	_inside = p.x >= 0.0 and p.y >= 0.0 and p.x < Const.SCREEN_W and p.y < Const.SCREEN_H


## Umschalt wurde gedrückt oder losgelassen.
func set_shift(down: bool) -> void:
	_shift_down = down


## Der Zeiger hat das Spielfenster verlassen (Kantenscrollen endet).
func leave_window() -> void:
	_inside = false


func position() -> Vector2:
	return Vector2(x, y)


func is_button_down(button: UiInputEvent.ButtonId) -> bool:
	return _buttons.has(button)


func set_button(button: UiInputEvent.ButtonId, held: bool) -> void:
	if held:
		_buttons[button] = true
	else:
		_buttons.erase(button)


## Wird die Hotkey-Aktion (z. B. `UiActions.SCROLL_LEFT`) gerade gehalten?
func is_action_held(action: StringName) -> bool:
	return _held_actions.has(action)


func set_action_held(action: StringName, held: bool) -> void:
	if held:
		_held_actions[action] = true
	else:
		_held_actions.erase(action)


## Fenster verliert den Fokus: gehaltene Tasten und Maustasten vergessen.
func clear_held() -> void:
	_held_actions.clear()
	_buttons.clear()
	_shift_down = false
