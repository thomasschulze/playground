class_name InventoryBar
extends Control
## Inventory that slides down from the top edge (cursor at the edge, key I or the bag icon).
## Click an item to carry it, click another to combine, right-click (or long-press) to look at it.

signal item_pressed(item_id: String, verb: VerbResolver.Verb)
signal item_hovered(item_id: String)

const HEIGHT := 34
const SLOT := 28

var is_open := false
var pinned := false
var selected_item := "":
	set(value):
		selected_item = value
		_update_highlight()

var _panel: Panel
var _slots: HBoxContainer
var _hint: Label
var _tween: Tween
var _hovered := ""
var _press := PressGesture.new()


func _ready() -> void:
	mouse_filter = Control.MOUSE_FILTER_IGNORE
	_panel = Panel.new()
	_panel.position = Vector2(0, -HEIGHT - 2)
	_panel.size = Vector2(480, HEIGHT)
	_panel.mouse_filter = Control.MOUSE_FILTER_STOP
	add_child(_panel)
	_slots = HBoxContainer.new()
	_slots.position = Vector2(8, 3)
	_slots.add_theme_constant_override("separation", 3)
	_slots.mouse_filter = Control.MOUSE_FILTER_IGNORE
	_panel.add_child(_slots)
	_hint = PixelUI.label("Noch nichts eingesteckt.", PixelUI.FONT_TEXT, PixelUI.DIM)
	_hint.position = Vector2(12, 10)
	_panel.add_child(_hint)


func set_items(item_ids: Array[String]) -> void:
	for child in _slots.get_children():
		child.queue_free()
	_hint.visible = item_ids.is_empty()
	for id in item_ids:
		var slot := TextureRect.new()
		slot.texture = load("res://assets/ui/slot.png")
		slot.custom_minimum_size = Vector2(SLOT, SLOT)
		slot.mouse_filter = Control.MOUSE_FILTER_STOP
		slot.set_meta("item_id", id)
		var icon := PixelUI.texture_rect(PixelUI.item_icon_path(id))
		icon.position = Vector2(2, 2)
		icon.mouse_filter = Control.MOUSE_FILTER_IGNORE
		slot.add_child(icon)
		slot.gui_input.connect(_on_slot_input.bind(id))
		slot.mouse_entered.connect(func() -> void: _hovered = id; item_hovered.emit(id))
		slot.mouse_exited.connect(func() -> void:
			if _hovered == id:
				_hovered = ""
				item_hovered.emit(""))
		_slots.add_child(slot)
	if not item_ids.has(selected_item):
		selected_item = ""
	_update_highlight.call_deferred()


var hovered_item: String:
	get: return _hovered if is_open else ""


func open(pin := false) -> void:
	pinned = pinned or pin
	if is_open:
		return
	is_open = true
	_slide(0.0)


func close() -> void:
	pinned = false
	if not is_open:
		return
	is_open = false
	_hovered = ""
	item_hovered.emit("")
	_slide(-HEIGHT - 2.0)


func toggle() -> void:
	if is_open:
		close()
	else:
		open(true)


## Called by the main scene with the cursor position: opens at the top edge, closes when left.
func track_pointer(pos: Vector2) -> void:
	if not is_open and pos.y < 5.0 and pos.x < 400.0:
		open()
	elif is_open and not pinned and pos.y > HEIGHT + 14.0:
		close()


func contains(pos: Vector2) -> bool:
	return is_open and pos.y < HEIGHT


func _slide(y: float) -> void:
	if _tween:
		_tween.kill()
	_tween = create_tween().set_trans(Tween.TRANS_QUART).set_ease(Tween.EASE_OUT)
	_tween.tween_property(_panel, "position:y", y, 0.18)


func _on_slot_input(event: InputEvent, item_id: String) -> void:
	if event is InputEventMouseButton:
		var mb := event as InputEventMouseButton
		if mb.button_index == MOUSE_BUTTON_LEFT:
			if mb.pressed:
				_press.press(mb.position)
			elif _press.is_pressed:
				item_pressed.emit(item_id, _press.release(mb.position))
			accept_event()
		elif mb.button_index == MOUSE_BUTTON_RIGHT and mb.pressed:
			item_pressed.emit(item_id, VerbResolver.Verb.LOOK)
			accept_event()


func _update_highlight() -> void:
	if _slots == null:
		return
	for slot in _slots.get_children():
		var lit: bool = slot.get_meta("item_id", "") == selected_item and not selected_item.is_empty()
		slot.modulate = Color(0.95, 1.4, 1.5) if lit else Color.WHITE
