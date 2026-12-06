class_name ClickTracker
extends RefCounted
## Merkt, ob und wo gerade gedrückt wird, und erkennt Doppelklicks (zwei kurze Klicks nahe beieinander; ein Ziehen zählt nicht).
## Gemeinsam für Maus und Touch im `InputMapper`.

const DOUBLE_CLICK_TIME := 0.35
const DOUBLE_CLICK_DIST := 6.0

## Zeitquelle in Sekunden; in Tests ersetzbar.
var clock: Callable = _default_clock

var _pressed: bool = false
var _press_pos: Vector2 = Vector2.ZERO
var _last_click_time: float = -1.0
var _last_click_pos: Vector2 = Vector2.ZERO


static func _default_clock() -> float:
	return Time.get_ticks_msec() / 1000.0


## Ein Zeiger wurde an `p` gedrückt.
func begin_press(p: Vector2) -> void:
	_pressed = true
	_press_pos = p


## Das Drücken ist beendet (oder abgebrochen).
func end_press() -> void:
	_pressed = false


func is_pressed() -> bool:
	return _pressed


## Meldet das Loslassen an `p`. Liefert true, wenn es der zweite Klick eines Doppelklicks war (der Zähler beginnt dann neu).
func register_click(p: Vector2) -> bool:
	if _pressed and _press_pos.distance_to(p) > DOUBLE_CLICK_DIST:
		return false # war ein Ziehen
	var now: float = float(clock.call())
	if now - _last_click_time < DOUBLE_CLICK_TIME and _last_click_pos.distance_to(p) < DOUBLE_CLICK_DIST:
		_last_click_time = -1.0
		_last_click_pos = Vector2.ZERO
		return true
	_last_click_time = now
	_last_click_pos = p
	return false
