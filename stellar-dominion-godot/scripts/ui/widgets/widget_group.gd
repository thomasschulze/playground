class_name WidgetGroup
extends RefCounted
## Besitzt eine Liste von Widgets: Hover, Drücken, Ziehen, Tastaturfokus und Bedienklänge (Port von `WidgetGroup`).
## Szenen leiten ihre Eingabe-Ereignisse (`UiInputEvent`) an `handle` weiter und zeichnen mit `draw`.

var widgets: Array[UiWidget] = []
var hover: UiWidget = null
var pressed: UiWidget = null
var focus: UiWidget = null
var time: float = 0.0

var _sounds: UiSounds


func _init(sounds: UiSounds) -> void:
	_sounds = sounds


func add(widget: UiWidget) -> UiWidget:
	widgets.append(widget)
	return widget


func clear() -> void:
	widgets.clear()
	hover = null
	pressed = null
	focus = null


func update(dt: float) -> void:
	time += dt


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
	return hover.tooltip if hover != null else ""


## Verarbeitet ein Ereignis. Liefert true, wenn ein Widget es verbraucht hat.
func handle(ev: UiInputEvent) -> bool:
	match ev.kind:
		UiInputEvent.Kind.POINTER_MOVE:
			if pressed != null:
				pressed.drag(ev.x, ev.y)
				return true
			var w := _at(ev.x, ev.y)
			var target: UiWidget = w if w != null and w.is_enabled() else null
			if target != hover:
				hover = target
				if target != null:
					focus = target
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
			pressed = w
			focus = w
			w.press(ev.x, ev.y)
			return true
		UiInputEvent.Kind.POINTER_UP:
			if ev.button != UiInputEvent.ButtonId.LEFT or pressed == null:
				return false
			var w := pressed
			pressed = null
			if w.contains(ev.x, ev.y):
				_sounds.click()
				w.activate()
			return true
		UiInputEvent.Kind.CANCEL:
			pressed = null
			return false
		UiInputEvent.Kind.KEY_DOWN:
			return _key(ev)
	return false


func _key(ev: UiInputEvent) -> bool:
	if focus != null and focus.is_visible_now() and focus.key(ev):
		return true
	var list: Array[UiWidget] = []
	for w in visible_widgets():
		if w.is_focusable():
			list.append(w)
	if list.is_empty():
		return false
	var i := list.find(focus)
	if ev.key == KEY_DOWN or ev.key == KEY_UP:
		var dir := 1 if ev.key == KEY_DOWN else -1
		focus = list[posmod(i + dir, list.size())]
		if i < 0:
			focus = list[0 if dir > 0 else list.size() - 1]
		_sounds.hover()
		return true
	if (ev.key == KEY_LEFT or ev.key == KEY_RIGHT) and focus != null and list.has(focus):
		if focus.adjust(1 if ev.key == KEY_RIGHT else -1):
			_sounds.hover()
			return true
	if (ev.key == KEY_ENTER or ev.key == KEY_SPACE or ev.key == KEY_KP_ENTER) and focus != null and list.has(focus):
		_sounds.click()
		focus.activate()
		return true
	return false


func draw(canvas: CanvasItem, painter: UiPainter) -> void:
	for w in visible_widgets():
		w.draw(canvas, painter, WidgetVisualState.new(w == hover, w == pressed, w == focus, time))
