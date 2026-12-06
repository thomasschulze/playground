class_name Subtitles
extends Control
## Spoken lines at the bottom of the screen: outlined pixel font, a queue, click to skip.
## Display time scales with the length of the line.

signal line_started(text: String)
signal queue_drained

var paused := false:
	set(value):
		paused = value
		if not paused and _label.text.is_empty():
			_next()

var _queue: Array[String] = []
var _label: Label
var _remaining := 0.0
var _shown_for := 0.0


func _ready() -> void:
	set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	mouse_filter = Control.MOUSE_FILTER_IGNORE
	_label = Label.new()
	_label.add_theme_font_override("font", load(PixelUI.FONT_OUTLINE))
	_label.add_theme_color_override("font_color", PixelUI.LIGHT)
	_label.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
	_label.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	_label.vertical_alignment = VERTICAL_ALIGNMENT_BOTTOM
	_label.mouse_filter = Control.MOUSE_FILTER_IGNORE
	_label.position = Vector2(24, 196)
	_label.size = Vector2(432, 68)
	add_child(_label)


var is_showing: bool:
	get: return not _label.text.is_empty()


func say(text: String) -> void:
	_queue.append(text)
	if not is_showing and not paused:
		_next()


func clear() -> void:
	_queue.clear()
	_label.text = ""
	_remaining = 0.0


## Skips the current line; returns true if there was one to skip (the click is then consumed).
func skip() -> bool:
	if not is_showing or _shown_for < 0.2:
		return is_showing
	_next()
	return true


func _next() -> void:
	if _queue.is_empty() or paused:
		_label.text = ""
		queue_drained.emit()
		return
	var text: String = _queue.pop_front()
	_label.text = text
	_remaining = 2.2 + text.length() * 0.055
	_shown_for = 0.0
	line_started.emit(text)


func _process(delta: float) -> void:
	if not is_showing or paused:
		return
	_shown_for += delta
	_remaining -= delta
	if _remaining <= 0.0:
		_next()
