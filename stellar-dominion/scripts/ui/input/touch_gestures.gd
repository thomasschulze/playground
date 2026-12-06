class_name TouchGestures
extends RefCounted
## Touch-Gesten des `InputMapper`: ein Finger verhält sich wie die linke Maustaste, Langdrücken wird zum Rechtsklick,
## zwei Finger verschieben die Karte (`PAN`). Die Gesten erzeugen `UiInputEvent`s und reichen sie an `emit` weiter.

## Haltezeit bis zum Rechtsklick (Sekunden) und Bewegung (Pixel), ab der ein Finger nicht mehr „still“ liegt.
const LONG_PRESS_TIME := 0.55
const TOUCH_SLOP := 10.0


## Ein aufliegender Finger.
class Finger:
	extends RefCounted
	var pos: Vector2
	var start: Vector2

	func _init(p: Vector2) -> void:
		pos = p
		start = p


var _state: InputState
var _clicks: ClickTracker
## `(ev: UiInputEvent) -> bool`: gibt ein Ereignis an den Verteiler des Mappers (true = verbraucht)
var _emit: Callable
var _fingers: Dictionary = {} ## Index → Finger
var _long_press_left: float = -1.0
var _long_press_pos: Vector2 = Vector2.ZERO
var _panning: bool = false


func _init(input_state: InputState, click_tracker: ClickTracker, emit_event: Callable) -> void:
	_state = input_state
	_clicks = click_tracker
	_emit = emit_event


func touch_down(index: int, p: Vector2) -> bool:
	_state.move_to(p, InputState.PointerType.TOUCH)
	_fingers[index] = Finger.new(p)
	if _fingers.size() == 1:
		_panning = false
		_send(UiInputEvent.pointer(UiInputEvent.Kind.POINTER_MOVE, p.x, p.y))
		var consumed := _send(UiInputEvent.pointer(UiInputEvent.Kind.POINTER_DOWN, p.x, p.y, UiInputEvent.ButtonId.LEFT))
		_clicks.begin_press(p)
		_long_press_left = LONG_PRESS_TIME
		_long_press_pos = p
		return consumed
	if _fingers.size() == 2:
		_long_press_left = -1.0
		if _clicks.is_pressed():
			_send(UiInputEvent.pointer(UiInputEvent.Kind.CANCEL, p.x, p.y))
		_clicks.end_press()
		_panning = true
	return true


func touch_move(index: int, p: Vector2) -> bool:
	if not _fingers.has(index):
		return false
	_state.move_to(p, InputState.PointerType.TOUCH)
	var finger: Finger = _fingers[index]
	var before := _centroid()
	finger.pos = p
	if _panning:
		var now := _centroid()
		return _send(UiInputEvent.pan(now.x, now.y, now - before))
	if finger.pos.distance_to(finger.start) > TOUCH_SLOP:
		_long_press_left = -1.0
	if _clicks.is_pressed():
		return _send(UiInputEvent.pointer(UiInputEvent.Kind.POINTER_MOVE, p.x, p.y))
	return false


## Finger hebt ab (`cancelled`: das System hat die Geste abgebrochen).
func touch_up(index: int, cancelled: bool) -> bool:
	if not _fingers.has(index):
		return false
	var finger: Finger = _fingers[index]
	_fingers.erase(index)
	_long_press_left = -1.0
	if _panning:
		if _fingers.is_empty():
			_panning = false
		return true
	var consumed := false
	if _clicks.is_pressed():
		var p := finger.pos
		consumed = _send(UiInputEvent.pointer(UiInputEvent.Kind.CANCEL if cancelled else UiInputEvent.Kind.POINTER_UP, p.x, p.y))
		if not cancelled and _clicks.register_click(p):
			_send(UiInputEvent.pointer(UiInputEvent.Kind.DOUBLE_CLICK, p.x, p.y))
		_clicks.end_press()
	return consumed


## Pro Frame: Langdrücken löst nach `LONG_PRESS_TIME` einen Rechtsklick aus.
func update(delta: float) -> void:
	if _long_press_left < 0.0:
		return
	_long_press_left -= delta
	if _long_press_left > 0.0:
		return
	_long_press_left = -1.0
	var p := _long_press_pos
	_send(UiInputEvent.pointer(UiInputEvent.Kind.CANCEL, p.x, p.y))
	_send(UiInputEvent.pointer(UiInputEvent.Kind.POINTER_DOWN, p.x, p.y, UiInputEvent.ButtonId.RIGHT))
	_send(UiInputEvent.pointer(UiInputEvent.Kind.POINTER_UP, p.x, p.y, UiInputEvent.ButtonId.RIGHT))
	_clicks.end_press()


func _send(ev: UiInputEvent) -> bool:
	return bool(_emit.call(ev))


func _centroid() -> Vector2:
	var sum := Vector2.ZERO
	for finger: Finger in _fingers.values():
		sum += finger.pos
	return sum / maxf(1.0, float(_fingers.size()))
