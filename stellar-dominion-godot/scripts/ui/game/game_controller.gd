class_name GameController
extends InputReceiver
## Eingabelogik im Spiel, bewusst einfach im C&C1-Stil (Port von ui/game/GameController.js):
##   Linksklick = Kontextaktion des aktiven Modus   Ziehen = Rahmenauswahl   Doppelklick = alle dieses Typs im Bild
##   Rechtsklick = Modus abbrechen, sonst abwählen
## dazu Kamerascrollen (Pfeile, Bildschirmrand, Minimap, Zwei-Finger) und Hotkeys.
##
## `handle(ev)` nimmt Dictionaries im Schema von `InputMapper.make_event` (kind, x, y, button, code, ctrl, shift …).

const SCROLL_SPEED := 560.0 ## Bildschirmpixel pro Sekunde bei Scrolltempo 1
const DRAG_THRESHOLD := 5.0
const GROUP_DOUBLE_TAP := 0.4


## Rahmenauswahl beim Ziehen (Bildschirmpixel; `active` erst nach Überschreiten der Schwelle).
class DragState:
	extends RefCounted
	var x0: float
	var y0: float
	var x1: float
	var y1: float
	var active: bool = false

	func _init(px: float, py: float) -> void:
		x0 = px
		y0 = py
		x1 = px
		y1 = py

	## Rahmen als ganzzahliges Rechteck (wie `drawOverlay`: Position und Größe gerundet, Kanten inklusive).
	func rect() -> Rect2i:
		var rx := floori(minf(x0, x1) + 0.5)
		var ry := floori(minf(y0, y1) + 0.5)
		return Rect2i(rx, ry, floori(absf(x1 - x0) + 0.5), floori(absf(y1 - y0) + 0.5))


var world: SimView
var player: int
var camera: Camera
var selection: Selection
var sounds: UiSounds
var announcer: MissionAudioPort
var settings: SettingsPort
var input: InputState

var mode: InteractionMode
var drag: DragState = null
var hover: HoverInfo = HoverInfo.new()
## Position des letzten Alarms (Leertaste springt dorthin); `has_alert` sagt, ob es einen gibt
var has_alert: bool = false
var last_alert: Vector2 = Vector2.ZERO

var _issue: Callable
var _mode_context: ModeContext
var _last_recall_n: int = -1
var _last_recall_t: float = -10.0
var _time: float = 0.0
var _edge_dir: String = ""


## `issue_command`: `(cmd: Dictionary) -> bool` gibt einen Befehl für den lokalen Spieler an die Sim aus (`true` = angenommen,
## siehe `GameSession.issue`). Welt und Spieler stammen aus der Auswahl.
func _init(view_camera: Camera, sel: Selection, ui_sounds: UiSounds, mission_announcer: MissionAudioPort,
		ui_settings: SettingsPort, input_state: InputState, issue_command: Callable) -> void:
	world = sel.world
	player = sel.player
	camera = view_camera
	selection = sel
	sounds = ui_sounds
	announcer = mission_announcer
	settings = ui_settings
	input = input_state
	_issue = issue_command
	_mode_context = ModeContext.new()
	_mode_context.world = world
	_mode_context.player = player
	_mode_context.selection = sel
	_mode_context.sounds = ui_sounds
	_mode_context.announcer = mission_announcer
	_mode_context.issue = issue_command
	_mode_context.select_entities = select
	_mode_context.set_mode = _set_mode
	mode = NormalMode.new(_mode_context)


## Gibt einen Befehl für den lokalen Spieler aus (der einzige Befehlsweg der UI; siehe `_init`). Liefert, ob die Sim ihn annahm.
func issue(command: Dictionary) -> bool:
	return bool(_issue.call(command))


# ---------------------------------------------------------------- Modi

func mode_name() -> StringName:
	return mode.mode_name()


func _set_mode(new_mode: InteractionMode) -> void:
	mode = new_mode


func reset_mode() -> void:
	mode = NormalMode.new(_mode_context)


## Startet das Platzieren eines fertigen Gebäudes; `still_ready: () -> bool`.
func start_placement(item: String, still_ready: Callable) -> void:
	mode = PlacementMode.new(_mode_context, item, still_ready)


## Schaltet ein Seitenleisten-Werkzeug (`&"sell"` / `&"repair"`) um.
func toggle_tool(tool: StringName) -> void:
	if mode.mode_name() == tool:
		mode = NormalMode.new(_mode_context)
	else:
		mode = StructureToolMode.new(_mode_context, tool)


# ---------------------------------------------------------------- Auswahl

## Wählt Entities: eigene Einheiten, sonst einzelne fremde Entity / Gebäude zur Ansicht, sonst leert es die Auswahl.
func select(entities: Array) -> void:
	var own: Array[int] = []
	for e: Entity in entities:
		if e.owner == player and not e.is_building:
			own.append(e.id)
	if not own.is_empty():
		selection.set_ids(own)
		sounds.select()
	elif not entities.is_empty():
		selection.set_ids([(entities[0] as Entity).id])
		sounds.click()
	else:
		selection.clear()


# ---------------------------------------------------------------- pro Frame

func update(dt: float) -> void:
	_time += dt
	_scroll(dt)
	_refresh_hover()
	if mode.expired():
		reset_mode()


func _scroll(dt: float) -> void:
	var speed := SCROLL_SPEED * settings.scroll_speed * dt
	var dx := 0.0
	var dy := 0.0
	if input.is_key_down("ArrowLeft"):
		dx -= 1.0
	if input.is_key_down("ArrowRight"):
		dx += 1.0
	if input.is_key_down("ArrowUp"):
		dy -= 1.0
	if input.is_key_down("ArrowDown"):
		dy += 1.0
	_edge_dir = ""
	if settings.edge_scroll and input.inside and input.type == "mouse" and drag == null:
		var ex := 0.0
		var ey := 0.0
		if input.x < Layout.EDGE_SCROLL_MARGIN:
			ex = -1.0
		elif input.x >= Layout.SCREEN_W - Layout.EDGE_SCROLL_MARGIN:
			ex = 1.0
		if input.y < Layout.EDGE_SCROLL_MARGIN:
			ey = -1.0
		elif input.y >= Layout.SCREEN_H - Layout.EDGE_SCROLL_MARGIN:
			ey = 1.0
		if ex != 0.0 or ey != 0.0:
			_edge_dir = ("n" if ey < 0.0 else ("s" if ey > 0.0 else "")) + ("w" if ex < 0.0 else ("e" if ex > 0.0 else ""))
			dx += ex
			dy += ey
	if dx != 0.0 or dy != 0.0:
		camera.scroll_by(dx * speed, dy * speed)


func _refresh_hover() -> void:
	var tile := camera.screen_to_tile(input.x, input.y)
	var h := HoverInfo.new()
	h.tile = tile
	h.target = _visible_target(tile)
	h.shift = input.is_key_down("ShiftLeft") or input.is_key_down("ShiftRight")
	hover = h


## Entity unter dem Zeiger, die der Spieler sehen darf.
func _visible_target(tile: Vector2) -> Entity:
	var e := world.pick(tile.x, tile.y)
	if e == null or e.owner == player:
		return e
	if e.is_building:
		var b := e as Building
		return e if world.is_explored(player, b.tx + (b.w >> 1), b.ty + (b.h >> 1)) else null
	return e if world.is_visible(player, floori(e.x), floori(e.y)) else null


## Platzierungs-Overlay für die Weltansicht (leer außerhalb des Platzierungsmodus oder abseits der Karte).
func placement_overlay() -> Dictionary:
	if not camera.contains_screen(input.x, input.y):
		return {}
	return mode.placement(hover)


## Id der Entity unter dem Zeiger oder 0.
func hover_id() -> int:
	return hover.target.id if hover.target != null else 0


## Zeigerart für den Mauszeiger.
func cursor() -> StringName:
	if _edge_dir != "":
		return StringName("scroll-" + _edge_dir) # `UiCursors.Kind.SCROLL_*`
	if not camera.contains_screen(input.x, input.y):
		return UiCursors.Kind.DEFAULT
	if drag != null and drag.active:
		return UiCursors.Kind.SELECT
	return mode.cursor(hover)


## Aktiver Auswahlrahmen in Bildschirmpixeln (leeres Rechteck, wenn keiner gezogen wird).
func drag_rect() -> Rect2i:
	if drag == null or not drag.active:
		return Rect2i()
	return drag.rect()


# ---------------------------------------------------------------- Eingabe

## Verarbeitet Zeiger- und Hotkey-Ereignisse im Spielfeld. Liefert true, wenn verbraucht.
func handle(ev: Dictionary) -> bool:
	match String(ev.get("kind", "")):
		"pointerdown": return _pointer_down(ev)
		"pointermove": return _pointer_move(ev)
		"pointerup": return _pointer_up(ev)
		"dblclick": return _double_click(ev)
		"cancel":
			drag = null
			return true
		"pan":
			camera.scroll_by(-float(ev.get("dx", 0.0)), -float(ev.get("dy", 0.0)))
			return true
		"keydown": return _key(ev)
	return false


func _pointer_down(ev: Dictionary) -> bool:
	var x := float(ev.get("x", 0.0))
	var y := float(ev.get("y", 0.0))
	if not camera.contains_screen(x, y):
		return false
	var button := int(ev.get("button", 0))
	if button == 2:
		if mode.mode_name() != &"normal":
			reset_mode()
		else:
			selection.clear()
		return true
	if button == 0:
		drag = DragState.new(x, y)
	return true


func _pointer_move(ev: Dictionary) -> bool:
	if drag == null:
		return false
	drag.x1 = maxf(0.0, minf(Layout.VIEW_W - 1.0, float(ev.get("x", 0.0))))
	drag.y1 = maxf(0.0, minf(Layout.VIEW_H - 1.0, float(ev.get("y", 0.0))))
	if not drag.active and mode.mode_name() == &"normal" and Vector2(drag.x1 - drag.x0, drag.y1 - drag.y0).length() > DRAG_THRESHOLD:
		drag.active = true
	return true


func _pointer_up(ev: Dictionary) -> bool:
	if int(ev.get("button", 0)) != 0 or drag == null:
		return false
	var d := drag
	drag = null
	if d.active:
		var a := camera.screen_to_tile(minf(d.x0, d.x1), minf(d.y0, d.y1))
		var b := camera.screen_to_tile(maxf(d.x0, d.x1), maxf(d.y0, d.y1))
		var units: Array[Entity] = []
		var combat: Array[Entity] = []
		for u in world.units_in_rect(a.x, a.y, b.x, b.y, player):
			if u.is_scripted:
				continue
			units.append(u)
			if not u.is_harvester:
				combat.append(u)
		select(combat if not combat.is_empty() else units)
		return true
	_refresh_hover()
	mode.click(hover)
	return true


func _double_click(ev: Dictionary) -> bool:
	var x := float(ev.get("x", 0.0))
	var y := float(ev.get("y", 0.0))
	if not camera.contains_screen(x, y) or mode.mode_name() != &"normal":
		return false
	var t := _visible_target(camera.screen_to_tile(x, y))
	if t == null or t.owner != player or t.is_building:
		return false
	var a := camera.screen_to_tile(0.0, 0.0)
	var b := camera.screen_to_tile(Layout.VIEW_W, Layout.VIEW_H)
	var same: Array[Entity] = []
	for u in world.units_in_rect(a.x, a.y, b.x, b.y, player):
		if u.type == t.type:
			same.append(u)
	select(same)
	return true


func _key(ev: Dictionary) -> bool:
	var code := String(ev.get("code", ""))
	if code.length() == 6 and code.begins_with("Digit") and code[5] >= "0" and code[5] <= "9":
		var n := int(code[5])
		if bool(ev.get("ctrl", false)) or bool(ev.get("shift", false)):
			if selection.assign_group(n) > 0:
				sounds.confirm()
		else:
			_recall(n)
		return true
	match code:
		"Escape":
			if mode.mode_name() != &"normal":
				reset_mode()
				return true
			return false
		"KeyS":
			var ids: Array[int] = []
			for u in selection.own_units():
				ids.append(u.id)
			if not ids.is_empty():
				_issue.call({ "type": Protocol.Command.STOP, "ids": ids })
				sounds.ack_move()
			return true
		"KeyA":
			if not selection.own_units().is_empty():
				mode = AttackMoveMode.new(_mode_context)
			return true
		"KeyD":
			for u in selection.own_units():
				if u.is_deployer:
					if world.can_deploy(u.id):
						_issue.call({ "type": Protocol.Command.DEPLOY, "id": u.id })
						sounds.ack_move()
					else:
						sounds.error()
					break
			return true
		"KeyH", "Home":
			center_on_base()
			return true
		"Space":
			if has_alert:
				camera.center_on_tile(last_alert.x, last_alert.y)
			return true
	return false


func _recall(n: int) -> void:
	var units := selection.recall_group(n)
	if units.is_empty():
		return
	var double_tap := _last_recall_n == n and _time - _last_recall_t < GROUP_DOUBLE_TAP
	_last_recall_n = n
	_last_recall_t = _time
	if double_tap:
		var cx := 0.0
		var cy := 0.0
		for u in units:
			cx += u.x
			cy += u.y
		camera.center_on_tile(cx / units.size(), cy / units.size())
	else:
		sounds.select()


func center_on_base() -> void:
	var c := world.base_center(player)
	camera.center_on_tile(c.x, c.y)


## Merkt sich die Position des letzten Alarms (Leertaste springt dorthin).
func note_alert(x: float, y: float) -> void:
	has_alert = true
	last_alert = Vector2(x, y)
