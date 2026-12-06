class_name UiSlider
extends UiWidget
## Waagerechter Schieberegler für Werte 0..1 mit Beschriftung links (Port von `Slider` in widgets.js).

const VALUE_W := 40

var label: String
## `() -> float` und `(value: float) -> void`
var getter: Callable
var setter: Callable
## Optional: `(value: float) -> String`; Standard ist die Prozentangabe.
var formatter: Callable
var label_w: int = 110


func _init(rect: Rect2i, slider_label: String, value_getter: Callable, value_setter: Callable) -> void:
	super._init(rect)
	label = slider_label
	getter = value_getter
	setter = value_setter


func _track_x() -> int:
	return x + label_w


func _track_w() -> int:
	return w - label_w - VALUE_W


func press(px: float, _py: float) -> void:
	_set_from(px)


func drag(px: float, _py: float) -> void:
	_set_from(px)


func _set_from(px: float) -> void:
	setter.call(clampf((px - _track_x()) / _track_w(), 0.0, 1.0))


func adjust(direction: int) -> bool:
	var v := roundf((float(getter.call()) + direction * 0.1) * 10.0) / 10.0
	setter.call(clampf(v, 0.0, 1.0))
	return true


func value_text() -> String:
	var v: float = getter.call()
	if formatter.is_valid():
		return String(formatter.call(v))
	return "%d%%" % GfxMath.js_round(v * 100.0)


func draw(canvas: CanvasItem, painter: UiPainter, state: Dictionary) -> void:
	var hot := bool(state.get("hover", false)) or bool(state.get("focus", false)) or bool(state.get("pressed", false))
	var shadow := Color("#05070a")
	painter.font.draw(canvas, label, x, y + 3, UiPainter.color_named("white") if hot else UiPainter.color_named("text"), HORIZONTAL_ALIGNMENT_LEFT, shadow)
	var tx := _track_x()
	var tw := _track_w()
	var value: float = getter.call()
	painter.bar(canvas, tx, y + 3, tw, 8, value, UiPainter.color_named("amber") if hot else UiPainter.color_named("amberDim"), 4)
	var kx := tx + GfxMath.js_round(value * (tw - 1))
	canvas.draw_rect(Rect2(kx - 2, y + 1, 5, 12), shadow)
	canvas.draw_rect(Rect2(kx - 1, y + 2, 3, 10), UiPainter.color_named("white") if hot else UiPainter.color_named("edgeLight"))
	painter.font.draw(canvas, value_text(), x + w, y + 3, UiPainter.color_named("amber"), HORIZONTAL_ALIGNMENT_RIGHT, shadow)
