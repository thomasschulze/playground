class_name UiTextField
extends UiWidget
## Einzeiliges Eingabefeld in Großbuchstaben (Missionscodes; Port von `TextField` in widgets.js).

var value: String = ""
var max_length: int
## Erlaubte Zeichen (nach Großschreibung), z. B. `^[A-Z0-9]$`
var allowed: RegEx
## `(text: String) -> void`, bei Enter und bei Aktivierung
var on_submit: Callable
var placeholder: String = ""


func _init(rect: Rect2i, length_limit: int, allowed_pattern: String, submit_handler: Callable) -> void:
	super._init(rect)
	max_length = length_limit
	allowed = RegEx.create_from_string(allowed_pattern)
	on_submit = submit_handler


func key(ev: Dictionary) -> bool:
	var code := String(ev.get("code", ""))
	if code == "Backspace":
		value = value.substr(0, value.length() - 1)
		return true
	if code == "Enter" or code == "NumpadEnter":
		on_submit.call(value)
		return true
	var ch := String(ev.get("key", "")).to_upper()
	if ch.length() == 1 and allowed.search(ch) != null and value.length() < max_length:
		value += ch
		return true
	return false


func activate() -> void:
	on_submit.call(value)


func draw(canvas: CanvasItem, painter: UiPainter, state: Dictionary) -> void:
	painter.panel(canvas, x, y, w, h, UiPainter.PanelStyle.SCREEN)
	var focus := bool(state.get("focus", false))
	var text := value if value != "" else ("" if focus else placeholder)
	painter.font.draw(canvas, text, x + 6, y + 4, UiPainter.color_named("cyan") if value != "" else UiPainter.color_named("cyanDim"))
	if focus and int(floorf(float(state.get("time", 0.0)) * 2.0)) % 2 == 0:
		var cx := x + 6 + painter.font.measure(value) + 2
		canvas.draw_rect(Rect2(cx, y + 3, 4, 9), UiPainter.color_named("cyan"))
