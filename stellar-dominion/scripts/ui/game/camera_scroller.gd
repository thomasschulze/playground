class_name CameraScroller
extends RefCounted
## Scrollt die Kamera: gehaltene Scroll-Tasten (Pfeile) und der Bildschirmrand (Zeiger an der Kante des Spielfelds).
## Die Kantenrichtung des letzten Bildes bestimmt auch die Zeigerart (Scrollpfeil).

const SPEED := 560.0 ## Bildschirmpixel pro Sekunde bei Scrolltempo 1

## Kantenrichtung (Komponenten -1/0/1, y nach unten) → Zeigerart des Scrollpfeils.
const EDGE_CURSORS := {
	Vector2i(0, -1): UiCursors.Kind.SCROLL_N,
	Vector2i(1, -1): UiCursors.Kind.SCROLL_NE,
	Vector2i(1, 0): UiCursors.Kind.SCROLL_E,
	Vector2i(1, 1): UiCursors.Kind.SCROLL_SE,
	Vector2i(0, 1): UiCursors.Kind.SCROLL_S,
	Vector2i(-1, 1): UiCursors.Kind.SCROLL_SW,
	Vector2i(-1, 0): UiCursors.Kind.SCROLL_W,
	Vector2i(-1, -1): UiCursors.Kind.SCROLL_NW,
}

## In welche Richtung drückt der Zeiger gerade gegen den Rand (`Vector2i.ZERO` = nicht)?
var edge_direction: Vector2i = Vector2i.ZERO

var _camera: Camera
var _input: InputState
var _settings: SettingsPort


func _init(view_camera: Camera, input_state: InputState, ui_settings: SettingsPort) -> void:
	_camera = view_camera
	_input = input_state
	_settings = ui_settings


## Ein Frame: Tasten und Rand scrollen die Kamera. `dragging`: gerade zieht der Spieler einen Auswahlrahmen (kein Randscrollen).
func update(dt: float, dragging: bool) -> void:
	var speed := SPEED * _settings.scroll_speed * dt
	var dir := Vector2.ZERO
	if _input.is_action_held(UiActions.SCROLL_LEFT):
		dir.x -= 1.0
	if _input.is_action_held(UiActions.SCROLL_RIGHT):
		dir.x += 1.0
	if _input.is_action_held(UiActions.SCROLL_UP):
		dir.y -= 1.0
	if _input.is_action_held(UiActions.SCROLL_DOWN):
		dir.y += 1.0
	edge_direction = Vector2i.ZERO
	if _settings.edge_scroll and _input.inside and _input.pointer_type == InputState.PointerType.MOUSE and not dragging:
		edge_direction = _edge_of(_input.position())
		dir += Vector2(edge_direction)
	if dir != Vector2.ZERO:
		_camera.scroll_by(dir.x * speed, dir.y * speed)


## Steht der Zeiger am Rand (und scrollt dort)? Nur dann gilt `edge_cursor()`.
func has_edge_cursor() -> bool:
	return EDGE_CURSORS.has(edge_direction)


## Scrollpfeil-Zeigerart der aktuellen Kantenrichtung (nur sinnvoll, wenn `has_edge_cursor()`; sonst `DEFAULT`).
func edge_cursor() -> UiCursors.Kind:
	return EDGE_CURSORS.get(edge_direction, UiCursors.Kind.DEFAULT)


static func _edge_of(p: Vector2) -> Vector2i:
	var ex := 0
	var ey := 0
	if p.x < Layout.EDGE_SCROLL_MARGIN:
		ex = -1
	elif p.x >= Layout.SCREEN_W - Layout.EDGE_SCROLL_MARGIN:
		ex = 1
	if p.y < Layout.EDGE_SCROLL_MARGIN:
		ey = -1
	elif p.y >= Layout.SCREEN_H - Layout.EDGE_SCROLL_MARGIN:
		ey = 1
	return Vector2i(ex, ey)
