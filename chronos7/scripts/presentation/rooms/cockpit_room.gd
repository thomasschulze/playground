extends RoomView
## Cockpit: shows the window picture of the current location (layer view_<Destination.window_view>),
## colours the dial lamps (free / selected / visited / locked), the core chambers with the inserted
## resonators and the charge glow, and writes the current year into the holo display.
## Data it reads from room.json: marker "year_display", params.window_light {window_view: colour}.

const LAMP_FREE := Color("ffb84a")
const LAMP_SELECTED := Color("6cff78")
const LAMP_VISITED := Color("5a2a2a")
const LAMP_LOCKED := Color("302830")
const YEAR_SIZE := Vector2(78, 14)

var _year: Label
var _blink := 0.0
var _selected_lamp: CanvasItem
var _views: Array[CanvasItem] = []


func _ready() -> void:
	for node in get_node("art").get_children():
		if node.name.begins_with("view_"):
			_views.append(node)
	_year = PixelUI.label("", PixelUI.FONT_BOLD, PixelUI.AMBER)
	_year.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	_year.vertical_alignment = VERTICAL_ALIGNMENT_CENTER
	_year.size = YEAR_SIZE
	_year.z_index = 9
	var marker := get_node_or_null("markers/year_display") as Node2D
	if marker:
		_year.position = (marker.position - YEAR_SIZE / 2).round()
	else:
		push_warning("Cockpit: Marker year_display fehlt im Manifest – Jahresanzeige ausgeblendet")
		_year.visible = false
	add_child(_year)
	super._ready()


func refresh(view: StateView) -> void:
	super.refresh(view)
	var machine := view.machine
	var here := machine.location
	var shown := "view_%s" % here.window_view
	for node in _views:
		node.visible = node.name == shown
	_refresh_lamps(machine)
	_refresh_core(view)
	var window_light := get_node_or_null("lights/window") as PointLight2D
	var colours: Dictionary = params.get("window_light", {})
	if window_light and colours.has(here.window_view):
		window_light.color = Color(colours[here.window_view])
	_year.text = here.display_year


func _refresh_lamps(machine: MachineView) -> void:
	_selected_lamp = null
	for destination in machine.dial_destinations:
		var lamp := get_node_or_null("art/lamp_%s" % destination.id) as CanvasItem
		if lamp == null:
			continue
		if machine.selected and machine.selected.id == destination.id:
			lamp.modulate = LAMP_SELECTED
			_selected_lamp = lamp
		elif machine.is_visited(destination.id) or machine.location.id == destination.id:
			lamp.modulate = LAMP_VISITED
		elif not machine.availability(destination.id).ok:
			lamp.modulate = LAMP_LOCKED
		else:
			lamp.modulate = LAMP_FREE


func _refresh_core(view: StateView) -> void:
	var machine := view.machine
	var slots := machine.slots
	for i in machine.slot_count:
		var glow := get_node_or_null("art/slot_%d" % (i + 1)) as CanvasItem
		if glow:
			glow.visible = i < slots.size()
			if i < slots.size():
				glow.modulate = view.item(slots[i]).resonator_color
	var core := get_node_or_null("art/core_glow") as CanvasItem
	if core:
		core.visible = machine.charge > 0
	var core_light := get_node_or_null("lights/core") as PointLight2D
	if core_light:
		core_light.enabled = machine.charge > 0


func _process(delta: float) -> void:
	_blink += delta
	if _selected_lamp:
		_selected_lamp.modulate.a = 1.0 if fmod(_blink, 0.8) < 0.5 else 0.35
