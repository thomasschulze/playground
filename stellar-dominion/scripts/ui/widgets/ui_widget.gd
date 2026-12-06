class_name UiWidget
extends RefCounted
## Basis der kleinen Menü-Widgets (Port von ui/widgets/widgets.js): Rechteck, Sichtbarkeit, Aktivierbarkeit und die
## Eingabe-Haken. Zustand von Zeiger und Fokus gehört der `WidgetGroup`; das Widget zeichnet sich nur.

var x: int
var y: int
var w: int
var h: int
var tooltip: String = ""
## Optionale Bedingungen `() -> bool`; sie überstimmen den gesetzten Zustand (`set_enabled` / `set_visible`), wenn vorhanden.
var enabled_when: Callable
var visible_when: Callable

var _enabled: bool = true
var _visible: bool = true


func _init(rect: Rect2i) -> void:
	x = rect.position.x
	y = rect.position.y
	w = rect.size.x
	h = rect.size.y


## Ist das Widget bedienbar? (Bedingung `enabled_when`, sonst der mit `set_enabled` gesetzte Zustand.) Einzige Lesestelle.
func is_enabled() -> bool:
	return bool(enabled_when.call()) if enabled_when.is_valid() else _enabled


## Wird das Widget angezeigt? (Bedingung `visible_when`, sonst der mit `set_visible` gesetzte Zustand.) Einzige Lesestelle.
func is_visible_now() -> bool:
	return bool(visible_when.call()) if visible_when.is_valid() else _visible


func set_enabled(on: bool) -> void:
	_enabled = on


func set_visible(on: bool) -> void:
	_visible = on


func is_focusable() -> bool:
	return is_enabled() and is_visible_now()


func contains(px: float, py: float) -> bool:
	return px >= x and py >= y and px < x + w and py < y + h


func rect() -> Rect2:
	return Rect2(x, y, w, h)


## Tastatur, solange das Widget den Fokus hat. Liefert true, wenn verbraucht (Texteingabe).
func handle_key(_ev: UiInputEvent) -> bool:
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


func draw(_canvas: CanvasItem, _painter: UiPainter, _state: WidgetVisualState) -> void:
	pass
