class_name WidgetGroup
extends RefCounted
## Besitzt eine Liste von Widgets: Hover, Drücken, Ziehen, Tastaturfokus und Bedienklänge (Port von `WidgetGroup`).
## Szenen leiten ihre Eingabe-Ereignisse (Dictionaries im Schema des `InputMapper`) an `handle` weiter und zeichnen mit `draw`.

var widgets: Array[UiWidget] = []
var hover: UiWidget = null
var pressed: UiWidget = null
var focus: UiWidget = null
var time: float = 0.0

var _audio: UiAudioPort


func _init(audio: UiAudioPort) -> void:
	_audio = audio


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
func handle(ev: Dictionary) -> bool:
	var x := float(ev.get("x", 0.0))
	var y := float(ev.get("y", 0.0))
	match String(ev.get("kind", "")):
		"pointermove":
			if pressed != null:
				pressed.drag(x, y)
				return true
			var w := _at(x, y)
			var target: UiWidget = w if w != null and w.is_enabled() else null
			if target != hover:
				hover = target
				if target != null:
					focus = target
					_audio.ui_hover()
			return w != null
		"pointerdown":
			if int(ev.get("button", 0)) != 0:
				return false
			var w := _at(x, y)
			if w == null:
				return false
			if not w.is_enabled():
				return true
			pressed = w
			focus = w
			w.press(x, y)
			return true
		"pointerup":
			if int(ev.get("button", 0)) != 0 or pressed == null:
				return false
			var w := pressed
			pressed = null
			if w.contains(x, y):
				_audio.ui_click()
				w.activate()
			return true
		"cancel":
			pressed = null
			return false
		"keydown":
			return _key(ev)
	return false


func _key(ev: Dictionary) -> bool:
	if focus != null and focus.is_visible_now() and focus.key(ev):
		return true
	var list: Array[UiWidget] = []
	for w in visible_widgets():
		if w.is_focusable():
			list.append(w)
	if list.is_empty():
		return false
	var i := list.find(focus)
	var code := String(ev.get("code", ""))
	if code == "ArrowDown" or code == "ArrowUp":
		var dir := 1 if code == "ArrowDown" else -1
		focus = list[posmod(i + dir, list.size())]
		if i < 0:
			focus = list[0 if dir > 0 else list.size() - 1]
		_audio.ui_hover()
		return true
	if (code == "ArrowLeft" or code == "ArrowRight") and focus != null and list.has(focus):
		if focus.adjust(1 if code == "ArrowRight" else -1):
			_audio.ui_hover()
			return true
	if (code == "Enter" or code == "Space" or code == "NumpadEnter") and focus != null and list.has(focus):
		_audio.ui_click()
		focus.activate()
		return true
	return false


func draw(canvas: CanvasItem, painter: UiPainter) -> void:
	for w in visible_widgets():
		w.draw(canvas, painter, { "hover": w == hover, "pressed": w == pressed, "focus": w == focus, "time": time })
