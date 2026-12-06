class_name UiWidget
extends RefCounted
## Basis der kleinen Menü-Widgets (Port von ui/widgets/widgets.js): Rechteck, Sichtbarkeit, Aktivierbarkeit und die
## Eingabe-Haken. Zustand von Zeiger und Fokus gehört der `WidgetGroup`; das Widget zeichnet sich nur.

var x: int
var y: int
var w: int
var h: int
var tooltip: String = ""
var enabled: bool = true
var visible: bool = true
## Optionale Bedingungen `() -> bool`; sie überstimmen `enabled` / `visible`, wenn gesetzt.
var enabled_when: Callable
var visible_when: Callable


func _init(rect: Rect2i) -> void:
	x = rect.position.x
	y = rect.position.y
	w = rect.size.x
	h = rect.size.y


func is_enabled() -> bool:
	return bool(enabled_when.call()) if enabled_when.is_valid() else enabled


func is_visible_now() -> bool:
	return bool(visible_when.call()) if visible_when.is_valid() else visible


func is_focusable() -> bool:
	return is_enabled() and is_visible_now()


func contains(px: float, py: float) -> bool:
	return px >= x and py >= y and px < x + w and py < y + h


## Tastatur, solange das Widget den Fokus hat. Liefert true, wenn verbraucht (Texteingabe).
func key(_ev: Dictionary) -> bool:
	return false


## Zeiger auf dem Widget gedrückt.
func press(_px: float, _py: float) -> void:
	pass


## Zeiger gezogen, während das Widget gedrückt ist.
func drag(_px: float, _py: float) -> void:
	pass


## Vollständiger Klick (Loslassen über dem Widget) oder Enter/Leertaste.
func activate() -> void:
	pass


## Links/Rechts auf der Tastatur. Liefert true, wenn behandelt.
func adjust(_direction: int) -> bool:
	return false


## `state`: `hover`, `pressed`, `focus` (bool) und `time` (Sekunden).
func draw(_canvas: CanvasItem, _painter: UiPainter, _state: Dictionary) -> void:
	pass
