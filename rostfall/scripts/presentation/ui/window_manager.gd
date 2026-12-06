class_name WindowManager
extends CanvasLayer
## Genau ein offenes Fenster, mittig über einem abgedunkelten Hintergrund (Modal in src/ui/dom.js). Esc und Klick daneben
## schließen es, sofern das Fenster `dismissable` ist. `is_open` sperrt die Spieleingabe.

signal opened(window_id: String)
signal closed(window_id: String)

var _dim := ColorRect.new()
var _center := CenterContainer.new()
var _current: GameWindow = null


func _init() -> void:
	layer = 20
	_dim.color = Color(0.02, 0.03, 0.05, 0.72)
	_dim.set_anchors_preset(Control.PRESET_FULL_RECT)
	_dim.mouse_filter = Control.MOUSE_FILTER_STOP
	_dim.gui_input.connect(_on_dim_input)
	_center.set_anchors_preset(Control.PRESET_FULL_RECT)
	_center.mouse_filter = Control.MOUSE_FILTER_IGNORE
	_dim.visible = false
	_center.visible = false
	add_child(_dim)
	add_child(_center)


func is_open() -> bool:
	return _current != null


func current_id() -> String:
	return _current.id if _current != null else ""


func current() -> GameWindow:
	return _current


## Öffnet `window` (ein bereits offenes wird still ersetzt, ohne `closed` für den Ersatz zu senden).
func open(window: GameWindow) -> void:
	_drop_current(false)
	_current = window
	window.close_requested.connect(close)
	_dim.visible = true
	_center.visible = true
	_center.add_child(window)
	window.refresh()
	opened.emit(window.id)


## Schließt das offene Fenster und meldet `closed`.
func close() -> void:
	_drop_current(true)


## Schließt das offene Fenster ohne `closed` (der Aufrufer öffnet gleich etwas anderes oder setzt das Spiel fort).
func close_silently() -> void:
	_drop_current(false)


## Esc: schließt, falls erlaubt. Liefert true, wenn etwas geschlossen wurde.
func dismiss() -> bool:
	if _current == null or not _current.dismissable:
		return false
	close()
	return true


func _drop_current(notify: bool) -> void:
	if _current == null:
		return
	var win := _current
	_current = null
	_dim.visible = false
	_center.visible = false
	_center.remove_child(win)
	win.queue_free()
	if notify:
		closed.emit(win.id)


func _on_dim_input(e: InputEvent) -> void:
	if e is InputEventMouseButton and e.pressed and e.button_index == MOUSE_BUTTON_LEFT:
		dismiss()
