class_name Sidebar
extends RefCounted
## Zustand und Eingabe der Seitenleiste im C&C1-Stil (Port der Logik von ui/game/Sidebar.js): rollender Credits-Zähler,
## Radar mit Ziehen und Alarm-Pings, Werkzeuge (Reparieren/Verkaufen/Menü) und zwei scrollbare Bau-Spalten.
## Gezeichnet wird in `SidebarView`. Klicks auf Bau-Icons und Werkzeuge gehen an den `GameController` (`click_build_option`, `toggle_tool`).
## Das Menü-Knopf meldet `menu_requested` (das Spielmodell öffnet das Pausenmenü).

## Der Menü-Knopf wurde gedrückt.
signal menu_requested

const PING_TIME := 4.0

var world: SimView
var player: int
var camera: Camera
var columns: Array[BuildColumn] = BuildColumn.create_default_columns()
var widgets: WidgetGroup
var repair_button: UiButton
var sell_button: UiButton
var menu_button: UiButton
## je Spalte `[hoch, runter]`
var scroll_buttons: Array[Array] = []
## Angezeigter (rollender) Credit-Stand
var shown_credits: float
## Alarm-Pings auf dem Radar
var pings: Array[RadarPing] = []
## Bau-Option unter dem Zeiger (null = keine)
var hover_option: BuildOption = null
var time: float = 0.0

var _controller: GameController
var _sounds: UiSounds
## Weltansicht (nur für die Umrechnung eines Radar-Klicks in eine Kachel)
var _world_view: WorldViewPort
var _radar_drag: bool = false


## Welt und Spieler stammen aus der Auswahl `sel`; Klang und Radar-Umrechnung aus den `ports`. Werkzeuge und Bau-Klicks gibt
## die Leiste an den `game_controller` weiter.
func _init(game_controller: GameController, view_camera: Camera, sel: Selection, ports: GameScreenPorts) -> void:
	_controller = game_controller
	world = sel.world
	player = sel.player
	camera = view_camera
	_sounds = ports.sounds
	_world_view = ports.world_view
	shown_credits = world.players[player].credits
	widgets = WidgetGroup.new(ports.sounds)
	_build_buttons()


func _build_buttons() -> void:
	var y := Layout.BUTTONS_Y
	var h := Layout.BUTTONS_H
	var x0 := Layout.SIDEBAR_X
	repair_button = UiButton.new(Rect2i(x0 + 4, y, 44, h), "", func() -> void: _controller.toggle_tool(InteractionMode.Kind.REPAIR))
	repair_button.tooltip = "Reparieren"
	repair_button.active_when = func() -> bool: return _controller.mode_kind() == InteractionMode.Kind.REPAIR
	sell_button = UiButton.new(Rect2i(x0 + 50, y, 44, h), "", func() -> void: _controller.toggle_tool(InteractionMode.Kind.SELL))
	sell_button.tooltip = "Verkaufen"
	sell_button.active_when = func() -> bool: return _controller.mode_kind() == InteractionMode.Kind.SELL
	menu_button = UiButton.new(Rect2i(x0 + 96, y, 44, h), "Menü", func() -> void: menu_requested.emit())
	menu_button.tooltip = "Spielmenü (Esc)"
	for b in [repair_button, sell_button, menu_button]:
		widgets.add(b)
	for col in columns:
		var cx := col.rect.bounds.position.x
		var up := UiButton.new(Rect2i(cx, Layout.SCROLL_Y, 31, Layout.SCROLL_H), "", func() -> void: col.scroll(-1))
		up.enabled_when = func() -> bool: return col.offset > 0
		var down := UiButton.new(Rect2i(cx + 33, Layout.SCROLL_Y, 31, Layout.SCROLL_H), "", func() -> void: col.scroll(1))
		down.enabled_when = func() -> bool: return col.offset < col.max_offset()
		widgets.add(up)
		widgets.add(down)
		scroll_buttons.append([up, down])


func radar_on() -> bool:
	return world.players[player].has_radar


## Alarm auf dem Radar (Tile-Koordinaten).
func ping(x: float, y: float) -> void:
	pings.append(RadarPing.new(Vector2(x, y), PING_TIME))


func update(dt: float) -> void:
	time += dt
	widgets.update(dt)
	var target := world.players[player].credits
	var diff := target - shown_credits
	if absf(diff) < 1.0:
		shown_credits = target
	else:
		shown_credits += signf(diff) * minf(absf(diff), maxf(30.0, absf(diff) * 3.0) * dt)
	for p in pings:
		p.time_left -= dt
	pings = pings.filter(func(p: RadarPing) -> bool: return p.time_left > 0.0)
	var options := world.build_options(player)
	for col in columns:
		col.set_options(options)
	if hover_option != null:
		hover_option = _find_option(hover_option.item)


func _find_option(item: String) -> BuildOption:
	for col in columns:
		for o in col.options:
			if o.item == item:
				return o
	return null


## Liegt die x-Koordinate in der Seitenleiste?
static func contains_x(x: float) -> bool:
	return x >= Layout.SIDEBAR_X


# ---------------------------------------------------------------- Eingabe

## Verarbeitet ein Zeiger-Ereignis. Liefert true, wenn die Seitenleiste es verbraucht. Die Tastatur gehört der Spielsteuerung
## (anders als im JS springt der Widget-Fokus der Leiste nicht auf Leertaste/Enter an).
func handle(ev: UiInputEvent) -> bool:
	if ev.kind == UiInputEvent.Kind.KEY_DOWN or ev.kind == UiInputEvent.Kind.KEY_UP:
		return false
	if ev.kind == UiInputEvent.Kind.POINTER_MOVE and _radar_drag:
		_radar_scroll(ev.x, ev.y)
		return true
	if ev.kind == UiInputEvent.Kind.POINTER_UP and _radar_drag and ev.button == UiInputEvent.ButtonId.LEFT:
		_radar_drag = false
		return true
	if not contains_x(ev.x):
		if ev.kind == UiInputEvent.Kind.POINTER_MOVE:
			hover_option = null
			widgets.handle(ev)
		return false
	if widgets.handle(ev):
		if ev.kind == UiInputEvent.Kind.POINTER_MOVE:
			hover_option = null
		return true
	match ev.kind:
		UiInputEvent.Kind.POINTER_MOVE:
			hover_option = _option_at(ev.x, ev.y)
		UiInputEvent.Kind.POINTER_DOWN:
			_pointer_down(ev)
		UiInputEvent.Kind.WHEEL:
			for col in columns:
				var left := float(col.rect.bounds.position.x)
				if ev.x >= left and ev.x < left + BuildColumn.ICON_W:
					if col.scroll(ev.scroll):
						_sounds.hover()
					break
	return true


func _pointer_down(ev: UiInputEvent) -> void:
	if Layout.RADAR.has_point(Vector2i(int(ev.x), int(ev.y))):
		if ev.button == UiInputEvent.ButtonId.LEFT and radar_on():
			_radar_drag = true
			_radar_scroll(ev.x, ev.y)
		return
	var o := _option_at(ev.x, ev.y)
	if o != null:
		_controller.click_build_option(o, ev.button)


func _option_at(x: float, y: float) -> BuildOption:
	for col in columns:
		var o := col.hit(x, y)
		if o != null:
			return o
	return null


func _radar_scroll(x: float, y: float) -> void:
	var t := _world_view.radar_tile(x, y, Rect2(Layout.RADAR))
	if WorldViewPort.has_tile(t):
		camera.center_on_tile(t.x, t.y)


# ---------------------------------------------------------------- Tooltip

## Tooltip für das Überfahrene (null, wenn nichts).
func tooltip() -> SidebarTooltip:
	if hover_option == null:
		var widget_tip := widgets.tooltip()
		if widget_tip != "" and widgets.hover != null:
			return SidebarTooltip.new(widgets.hover.y, widget_tip)
		return null
	var rect := Rect2i()
	for col in columns:
		if col.options.has(hover_option):
			rect = col.rect_of(hover_option)
			break
	if rect.size == Vector2i.ZERO:
		return null
	return BuildTooltip.for_option(hover_option, rect.position.y)
