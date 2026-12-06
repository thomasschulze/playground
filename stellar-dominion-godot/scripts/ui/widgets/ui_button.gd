class_name UiButton
extends UiWidget
## Druckknopf mit Beschriftung oder eigenem Symbol (Port von `Button` in widgets.js).

var label: String = ""
## Wird bei Aktivierung aufgerufen: `() -> void`
var on_click: Callable
## Optional: `() -> bool`, ob der Knopf als eingerastet (aktiv) gezeichnet wird
var active_when: Callable
## Optional: Symbolmaler `(canvas: CanvasItem, cx: int, cy: int, state: UiPainter.ButtonState) -> void` statt Beschriftung
var icon_painter: Callable
var text_scale: int = 1


func _init(rect: Rect2i, button_label: String, click_handler: Callable) -> void:
	super._init(rect)
	label = button_label
	on_click = click_handler


func activate() -> void:
	if is_enabled() and on_click.is_valid():
		on_click.call()


func is_active() -> bool:
	return active_when.is_valid() and bool(active_when.call())


func draw(canvas: CanvasItem, painter: UiPainter, state: Dictionary) -> void:
	var s := visual_state(state)
	painter.button(canvas, x, y, w, h, "" if icon_painter.is_valid() else label, s, UiPainter.STATE_TEXT_COLOR, text_scale)
	if icon_painter.is_valid():
		icon_painter.call(canvas, x + (w >> 1), y + (h >> 1), s)


## Darstellungszustand in der Reihenfolge des JS: gesperrt, gedrückt, eingerastet, überfahren/fokussiert, normal.
func visual_state(state: Dictionary) -> UiPainter.ButtonState:
	if not is_enabled():
		return UiPainter.ButtonState.DISABLED
	if bool(state.get("pressed", false)):
		return UiPainter.ButtonState.PRESSED
	if is_active():
		return UiPainter.ButtonState.ACTIVE
	if bool(state.get("hover", false)) or bool(state.get("focus", false)):
		return UiPainter.ButtonState.HOVER
	return UiPainter.ButtonState.NORMAL
