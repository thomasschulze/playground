class_name WidgetVisualState
extends RefCounted
## Darstellungszustand eines Widgets beim Zeichnen: Zeiger darüber, gedrückt, Tastaturfokus und die Zeit der Gruppe
## (für Blinken). Die `WidgetGroup` erzeugt ihn je Widget und Bild.

var hover: bool = false
var pressed: bool = false
var focus: bool = false
## Zeit der Widget-Gruppe in Sekunden
var time: float = 0.0


func _init(group_time: float = 0.0) -> void:
	time = group_time


## Zustand mit dem Zeiger über dem Widget.
static func hovered(group_time: float = 0.0) -> WidgetVisualState:
	var state := WidgetVisualState.new(group_time)
	state.hover = true
	return state


## Zustand eines gedrückten Widgets (Zeiger darüber, Taste unten).
static func held(group_time: float = 0.0) -> WidgetVisualState:
	var state := WidgetVisualState.hovered(group_time)
	state.pressed = true
	return state


## Zustand eines Widgets mit Tastaturfokus.
static func focused(group_time: float = 0.0) -> WidgetVisualState:
	var state := WidgetVisualState.new(group_time)
	state.focus = true
	return state


## Hervorgehoben, wenn der Zeiger darüber liegt, es gedrückt ist oder den Fokus hat.
func is_hot() -> bool:
	return hover or focus or pressed
