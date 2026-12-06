class_name UiChoice
extends UiWidget
## Auswahl „< Wert >“, die durch eine Liste von `{label, value}` blättert (Port von `Choice` in widgets.js).

const ARROW_W := 14

var label: String
var options: Array[Dictionary]
var getter: Callable
var setter: Callable
var label_w: int = 110

var _press_direction: int = 1


func _init(rect: Rect2i, choice_label: String, choice_options: Array[Dictionary], value_getter: Callable, value_setter: Callable) -> void:
	super._init(rect)
	label = choice_label
	options = choice_options
	getter = value_getter
	setter = value_setter


func current_index() -> int:
	var current: Variant = getter.call()
	for i in options.size():
		if options[i]["value"] == current:
			return i
	return 0


func press(px: float, _py: float) -> void:
	_press_direction = -1 if px < x + label_w + ARROW_W else 1


func activate() -> void:
	adjust(_press_direction)


func adjust(direction: int) -> bool:
	var n := options.size()
	setter.call(options[(current_index() + direction + n) % n]["value"])
	return true


func draw(canvas: CanvasItem, painter: UiPainter, state: Dictionary) -> void:
	var hot := bool(state.get("hover", false)) or bool(state.get("focus", false)) or bool(state.get("pressed", false))
	painter.font.draw(canvas, label, x, y + 3, UiPainter.color_named("white") if hot else UiPainter.color_named("text"), HORIZONTAL_ALIGNMENT_LEFT, Color("#05070a"))
	var bx := x + label_w
	var bw := w - label_w
	painter.panel(canvas, bx, y, bw, h, UiPainter.PanelStyle.INSET)
	var arrow := UiPainter.color_named("amber") if hot else UiPainter.color_named("amberDim")
	painter.font.draw(canvas, "<", bx + 5, y + 3, arrow)
	painter.font.draw(canvas, ">", bx + bw - 9, y + 3, arrow)
	painter.font.draw(canvas, String(options[current_index()]["label"]), bx + (bw >> 1), y + 3,
			UiPainter.color_named("white") if hot else UiPainter.color_named("amber"), HORIZONTAL_ALIGNMENT_CENTER)
