class_name Sidebar
extends RefCounted
## Zustand und Eingabe der Seitenleiste im C&C1-Stil (Port der Logik von ui/game/Sidebar.js): rollender Credits-Zähler,
## Radar mit Ziehen und Alarm-Pings, Werkzeuge (Reparieren/Verkaufen/Menü) und zwei scrollbare Bau-Spalten.
## Gezeichnet wird in `SidebarView`. Befehle gehen über `BuildColumn.click_option` und den `GameController`.

const PING_TIME := 4.0

var world: SimView
var player: int
var camera: Camera
var controller: GameController
var columns: Array[BuildColumn] = BuildColumn.create_default_columns()
var widgets: WidgetGroup
var repair_button: UiButton
var sell_button: UiButton
var menu_button: UiButton
## je Spalte `[hoch, runter]`
var scroll_buttons: Array[Array] = []
## Angezeigter (rollender) Credit-Stand
var shown_credits: float
## Alarm-Pings auf dem Radar: `{x, y, t}` in Tiles und Restsekunden
var pings: Array[Dictionary] = []
## Bau-Option unter dem Zeiger (null = keine)
var hover_option: BuildOption = null
var time: float = 0.0

var _sounds: UiSounds
var _announcer: MissionAudioPort
## `(x: float, y: float, radar: Rect2) -> Variant`: Kachel (`Vector2`) unter einem Radarpunkt oder `null` (`WorldViewPort.radar_tile`)
var _radar_tile: Callable
var _open_menu: Callable
var _radar_drag: bool = false


## Welt, Spieler und Kamera stammen vom `controller`. `radar_tile`: siehe `_radar_tile`; `open_menu`: `() -> void` öffnet das Spielmenü.
func _init(game_controller: GameController, radar_tile: Callable, ui_sounds: UiSounds, mission_announcer: MissionAudioPort,
		open_menu: Callable) -> void:
	controller = game_controller
	world = controller.world
	player = controller.player
	camera = controller.camera
	_radar_tile = radar_tile
	_sounds = ui_sounds
	_announcer = mission_announcer
	_open_menu = open_menu
	shown_credits = world.players[player].credits
	widgets = WidgetGroup.new(ui_sounds)
	_build_buttons()


func _build_buttons() -> void:
	var y := Layout.BUTTONS_Y
	var h := Layout.BUTTONS_H
	var x0 := Layout.SIDEBAR_X
	repair_button = UiButton.new(Rect2i(x0 + 4, y, 44, h), "", func() -> void: controller.toggle_tool(&"repair"))
	repair_button.tooltip = "Reparieren"
	repair_button.active_when = func() -> bool: return controller.mode_name() == &"repair"
	sell_button = UiButton.new(Rect2i(x0 + 50, y, 44, h), "", func() -> void: controller.toggle_tool(&"sell"))
	sell_button.tooltip = "Verkaufen"
	sell_button.active_when = func() -> bool: return controller.mode_name() == &"sell"
	menu_button = UiButton.new(Rect2i(x0 + 96, y, 44, h), "Menü", _open_menu)
	menu_button.tooltip = "Spielmenü (Esc)"
	for b in [repair_button, sell_button, menu_button]:
		widgets.add(b)
	for col in columns:
		var cx: int = col.rect["x"]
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
	pings.append({ "x": x, "y": y, "t": PING_TIME })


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
		p["t"] = float(p["t"]) - dt
	pings = pings.filter(func(p: Dictionary) -> bool: return float(p["t"]) > 0.0)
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
func handle(ev: Dictionary) -> bool:
	var kind := String(ev.get("kind", ""))
	if kind == "keydown" or kind == "keyup":
		return false
	var x := float(ev.get("x", 0.0))
	var y := float(ev.get("y", 0.0))
	if kind == "pointermove" and _radar_drag:
		_radar_scroll(x, y)
		return true
	if kind == "pointerup" and _radar_drag and int(ev.get("button", 0)) == 0:
		_radar_drag = false
		return true
	if not contains_x(x):
		if kind == "pointermove":
			hover_option = null
			widgets.handle(ev)
		return false
	if widgets.handle(ev):
		if kind == "pointermove":
			hover_option = null
		return true
	match kind:
		"pointermove":
			hover_option = _option_at(x, y)
		"pointerdown":
			_pointer_down(ev, x, y)
		"wheel":
			for col in columns:
				if x >= float(col.rect["x"]) and x < float(col.rect["x"]) + BuildColumn.ICON_W:
					if col.scroll(int(ev.get("deltaY", 0))):
						_sounds.hover()
					break
	return true


func _pointer_down(ev: Dictionary, x: float, y: float) -> void:
	var button := int(ev.get("button", 0))
	if Layout.RADAR.has_point(Vector2i(int(x), int(y))):
		if button == 0 and radar_on():
			_radar_drag = true
			_radar_scroll(x, y)
		return
	var o := _option_at(x, y)
	if o != null:
		BuildColumn.click_option(o, button, controller.issue, _sounds, _announcer, _place)


func _place(item: String) -> void:
	controller.start_placement(item, func() -> bool: return BuildColumn.structure_ready(world, player, item))


func _option_at(x: float, y: float) -> BuildOption:
	for col in columns:
		var o := col.hit(x, y)
		if o != null:
			return o
	return null


func _radar_scroll(x: float, y: float) -> void:
	var t: Variant = _radar_tile.call(x, y, Rect2(Layout.RADAR))
	if t != null:
		camera.center_on_tile((t as Vector2).x, (t as Vector2).y)


# ---------------------------------------------------------------- Tooltip

## Tooltip für das Überfahrene (leer, wenn nichts): `y` (Anker), `title`, `extra` = Liste `{text, color}` (Farbname der UI-Palette).
func tooltip() -> Dictionary:
	if hover_option == null:
		var tip := widgets.tooltip()
		if tip != "" and widgets.hover != null:
			return { "y": widgets.hover.y, "title": tip, "extra": [] }
		return {}
	var rect := Rect2i()
	for col in columns:
		if col.options.has(hover_option):
			rect = col.rect_of(hover_option)
			break
	if rect.size == Vector2i.ZERO:
		return {}
	var item := hover_option.item
	var unit_def: Dictionary = UnitDefs.UNITS.get(item, {})
	var building_def: Dictionary = BuildingDefs.BUILDINGS.get(item, {})
	var def: Dictionary = unit_def if not unit_def.is_empty() else building_def
	var extra: Array[Dictionary] = []
	if def.get("desc") != null:
		extra.append({ "text": String(def["desc"]), "color": "text" })
	var blocked := BuildColumn.blocked_text(hover_option)
	if blocked != "":
		extra.append({ "text": blocked, "color": "red" })
	if building_def.has("power") and int(building_def["power"]) != 0:
		var power := int(building_def["power"])
		extra.append({ "text": "Energie +%d" % power if power > 0 else "Energiebedarf %d" % -power, "color": "green" if power > 0 else "amberDim" })
	var hint := "Linksklick: platzieren" if hover_option.ready else "Linksklick: bauen  ·  Rechtsklick: abbrechen"
	extra.append({ "text": hint, "color": "grey" })
	return { "y": rect.position.y, "title": "%s  ·  %d CR" % [hover_option.display_name, hover_option.cost], "extra": extra }
