class_name InputState
extends RefCounted
## Abfragbarer Eingabezustand (JS: `InputRouter.pointer` / `.keys`): Zeigerposition in Spielpixeln, gehaltene Maustasten,
## gehaltene Hotkey-Aktionen und Umschalt. Der `InputMapper` pflegt ihn; die Spielsteuerung liest ihn (Kantenscrollen,
## Pfeiltasten, Umschalt-Klick, Zeigerart des Mauszeigers).

## Womit der Zeiger zuletzt bewegt wurde.
enum PointerType { MOUSE, TOUCH }

var x: float = 320.0
var y: float = 180.0
## Zeiger liegt im Spielfenster
var inside: bool = false
var pointer_type: PointerType = PointerType.MOUSE
## Umschalt ist gehalten (Mausereignisse tragen den Zustand mit, Tastenereignisse ebenso)
var shift_down: bool = false

var _buttons: Dictionary = {} ## UiInputEvent.ButtonId → true
var _held_actions: Dictionary = {} ## StringName → true


## Setzt die Zeigerposition; `inside` folgt dem Spielfenster.
func move_to(p: Vector2, type: PointerType) -> void:
	x = p.x
	y = p.y
	pointer_type = type
	inside = p.x >= 0.0 and p.y >= 0.0 and p.x < Const.SCREEN_W and p.y < Const.SCREEN_H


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
	shift_down = false
