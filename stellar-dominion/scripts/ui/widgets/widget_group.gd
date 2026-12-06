class_name WidgetGroup
extends RefCounted
## Besitzt eine Liste von Widgets: Hover, Drücken, Ziehen, Tastaturfokus und Bedienklänge (Port von `WidgetGroup`).
## Szenen leiten ihre Eingabe-Ereignisse (`UiInputEvent`) an `handle` weiter und zeichnen mit `draw`.

var widgets: Array[UiWidget] = []
## Widget unter dem Zeiger (nur lesbar)
var hover: UiWidget:
	get:
		return _hover
## Widget, auf dem die Maustaste gedrückt ist (nur lesbar)
var pressed: UiWidget:
	get:
		return _pressed
## Widget mit Tastaturfokus (setzen mit `set_focus`)
var focus: UiWidget:
	get:
		return _focus
## Zeit der Gruppe in Sekunden (nur lesbar)
var time: float:
	get:
		return _time

var _sounds: UiSounds
var _hover: UiWidget = null
var _pressed: UiWidget = null
var _focus: UiWidget = null
var _time: float = 0.0


func _init(sounds: UiSounds) -> void:
	_sounds = sounds


func add(widget: UiWidget) -> UiWidget:
	widgets.append(widget)
	return widget


func clear() -> void:
	widgets.clear()
	_hover = null
	_pressed = null
	_focus = null


## Gibt `widget` (oder niemandem: null) den Tastaturfokus.
func set_focus(widget: UiWidget) -> void:
	_focus = widget


func update(dt: float) -> void:
	_time += dt


func visible_widgets() -> Array[UiWidget]:
	var out: Array[UiWidget] = []
	for w in widgets:
		if w.is_visible_now():
			out.append(w)
	return out


func _at(px: float, py: float) -> UiWidget:
	var list := visible_widgets()
	for i in range(list.size() - 1, -1, -1):
		if list[i].contains(px, py):
			return list[i]
	return null


## Das erste sichtbare Widget (Anfangsfokus).
func first_visible() -> UiWidget:
	var list := visible_widgets()
	return list[0] if not list.is_empty() else null


## Tooltip des überfahrenen Widgets (leer, wenn keines).
func tooltip() -> String:
	return _hover.tooltip if _hover != null else ""


## Verarbeitet ein Ereignis. Liefert true, wenn ein Widget es verbraucht hat.
func handle(ev: UiInputEvent) -> bool:
	match ev.kind:
		UiInputEvent.Kind.POINTER_MOVE:
			if _pressed != null:
				_pressed.drag(ev.x, ev.y)
				return true
			var w := _at(ev.x, ev.y)
			var target: UiWidget = w if w != null and w.is_enabled() else null
			if target != _hover:
				_hover = target
				if target != null:
					_focus = target
					_sounds.hover()
			return w != null
		UiInputEvent.Kind.POINTER_DOWN:
			if ev.button != UiInputEvent.ButtonId.LEFT:
				return false
			var w := _at(ev.x, ev.y)
			if w == null:
				return false
			if not w.is_enabled():
				return true
			_pressed = w
			_focus = w
			w.press(ev.x, ev.y)
			return true
		UiInputEvent.Kind.POINTER_UP:
			if ev.button != UiInputEvent.ButtonId.LEFT or _pressed == null:
				return false
			var w := _pressed
			_pressed = null
			if w.contains(ev.x, ev.y):
				_sounds.click()
				w.activate()
			return true
		UiInputEvent.Kind.CANCEL:
			_pressed = null
			return false
		UiInputEvent.Kind.KEY_DOWN:
			return _key(ev)
	return false


func _key(ev: UiInputEvent) -> bool:
	if _focus != null and _focus.is_visible_now() and _focus.handle_key(ev):
		return true
	var list: Array[UiWidget] = []
	for w in visible_widgets():
		if w.is_focusable():
			list.append(w)
	if list.is_empty():
		return false
	var i := list.find(_focus)
	if ev.key == KEY_DOWN or ev.key == KEY_UP:
		var dir := 1 if ev.key == KEY_DOWN else -1
		_focus = list[posmod(i + dir, list.size())]
		if i < 0:
			_focus = list[0 if dir > 0 else list.size() - 1]
		_sounds.hover()
		return true
	if (ev.key == KEY_LEFT or ev.key == KEY_RIGHT) and _focus != null and list.has(_focus):
		if _focus.adjust(1 if ev.key == KEY_RIGHT else -1):
			_sounds.hover()
			return true
	if (ev.key == KEY_ENTER or ev.key == KEY_SPACE or ev.key == KEY_KP_ENTER) and _focus != null and list.has(_focus):
		_sounds.click()
		_focus.activate()
		return true
	return false


func _visual_state_of(widget: UiWidget) -> WidgetVisualState:
	var state := WidgetVisualState.new(_time)
	state.hover = widget == _hover
	state.pressed = widget == _pressed
	state.focus = widget == _focus
	return state


func draw(canvas: CanvasItem, painter: UiPainter) -> void:
	for w in visible_widgets():
		w.draw(canvas, painter, _visual_state_of(w))
