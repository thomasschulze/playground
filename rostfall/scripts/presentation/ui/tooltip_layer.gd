class_name TooltipLayer
extends CanvasLayer
## Ein gemeinsamer Tooltip (Tooltip in src/ui/dom.js): folgt dem Mauszeiger, nimmt BBCode. Controls melden sich mit `attach`
## an; die Weltansicht ruft `show_at`/`hide_tip` direkt. Frisst keine Mausereignisse.

const OFFSET := Vector2(16, 12)

var _panel := UiStyle.panel(Color(0.05, 0.06, 0.09, 0.97), UiStyle.BORDER_HI, 8)
var _text := UiStyle.rich("", 15, 280.0)
var _current := ""


func _init() -> void:
	layer = 50
	_panel.visible = false
	_panel.mouse_filter = Control.MOUSE_FILTER_IGNORE
	_panel.add_child(_text)
	add_child(_panel)


## Zeigt `bbcode` neben `screen_pos` (Fensterkoordinaten); leerer Text blendet aus.
func show_at(bbcode: String, screen_pos: Vector2) -> void:
	if bbcode == "":
		hide_tip()
		return
	if bbcode != _current:
		_current = bbcode
		_text.text = bbcode
		_panel.reset_size()
	_panel.visible = true
	var win := get_viewport().get_visible_rect().size
	var size := _panel.get_combined_minimum_size()
	_panel.position = Vector2(clampf(screen_pos.x + OFFSET.x, 8.0, maxf(8.0, win.x - size.x - 8.0)), clampf(screen_pos.y + OFFSET.y, 8.0, maxf(8.0, win.y - size.y - 8.0)))


func hide_tip() -> void:
	_current = ""
	_panel.visible = false


func is_showing() -> bool:
	return _panel.visible


## Hängt einen Tooltip an ein Control: `provider` liefert den BBCode erst beim Überfahren (immer aktueller Zustand).
func attach(control: Control, provider: Callable) -> void:
	control.mouse_filter = Control.MOUSE_FILTER_STOP if control.mouse_filter == Control.MOUSE_FILTER_IGNORE else control.mouse_filter
	control.mouse_exited.connect(hide_tip)
	control.gui_input.connect(func(e: InputEvent) -> void:
		if e is InputEventMouseMotion:
			show_at(provider.call(), control.get_global_mouse_position()))
	control.mouse_entered.connect(func() -> void: show_at(provider.call(), control.get_global_mouse_position()))
	control.tree_exiting.connect(hide_tip)
