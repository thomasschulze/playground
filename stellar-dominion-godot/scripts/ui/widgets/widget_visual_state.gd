class_name WidgetVisualState
extends RefCounted
## Darstellungszustand eines Widgets beim Zeichnen: Zeiger darüber, gedrückt, Tastaturfokus und die Zeit der Gruppe
## (für Blinken). Die `WidgetGroup` erzeugt ihn je Widget und Bild.

var hover: bool = false
var pressed: bool = false
var focus: bool = false
## Zeit der Widget-Gruppe in Sekunden
var time: float = 0.0


func _init(is_hover: bool = false, is_pressed: bool = false, has_focus: bool = false, group_time: float = 0.0) -> void:
	hover = is_hover
	pressed = is_pressed
	focus = has_focus
	time = group_time


## Hervorgehoben, wenn der Zeiger darüber liegt, es gedrückt ist oder den Fokus hat.
func is_hot() -> bool:
	return hover or focus or pressed
