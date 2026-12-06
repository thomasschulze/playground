class_name GameController
extends InputReceiver
## Eingabelogik im Spiel, bewusst einfach im C&C1-Stil (Port von ui/game/GameController.js):
##   Linksklick = Kontextaktion des aktiven Modus   Ziehen = Rahmenauswahl   Doppelklick = alle dieses Typs im Bild
##   Rechtsklick = Modus abbrechen, sonst abwählen
## dazu Kamerascrollen (`CameraScroller`: Pfeile, Bildschirmrand; Minimap und Zwei-Finger-Pan) und Hotkeys.
##
## `handle(ev)` nimmt `UiInputEvent`s; Hotkeys kommen als Aktionen (`UiActions`), nie als Tastencodes.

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
var input: InputState

var mode: InteractionMode
var drag: DragState = null
var hover: HoverInfo = HoverInfo.new()
## Position des letzten Alarms (Leertaste springt dorthin); `has_alert` sagt, ob es einen gibt
var has_alert: bool = false
var last_alert: Vector2 = Vector2.ZERO

var _issue: Callable
var _mode_context: ModeContext
var _scroller: CameraScroller
## Hotkey-Aktion → Wirkung (Kontrollgruppen und Esc behandelt `_key` selbst)
var _hotkeys: Dictionary[StringName, Callable] = {}
var _last_recall_n: int = -1
var _last_recall_t: float = -10.0
var _time: float = 0.0


## `ports`: Klang, Ansagen, Einstellungen und Zeigerzustand (`GameScreenPorts`). `issue_command`: `(cmd: Dictionary) -> bool`
## gibt einen Befehl für den lokalen Spieler an die Sim aus (`true` = angenommen, siehe `GameSession.issue`).
## Welt und Spieler stammen aus der Auswahl.
func _init(view_camera: Camera, sel: Selection, ports: GameScreenPorts, issue_command: Callable) -> void:
	world = sel.world
	player = sel.player
	camera = view_camera
	selection = sel
	sounds = ports.sounds
	announcer = ports.mission_audio
	input = ports.input
	_issue = issue_command
	_scroller = CameraScroller.new(view_camera, ports.input, ports.settings)
	_mode_context = ModeContext.new()
	_mode_context.world = world
	_mode_context.player = player
	_mode_context.selection = sel
	_mode_context.sounds = sounds
	_mode_context.announcer = announcer
	_mode_context.issue = issue_command
	_mode_context.normal_requested.connect(reset_mode)
	_mode_context.selection_requested.connect(select)
	mode = NormalMode.new(_mode_context)
	_hotkeys = {
		UiActions.STOP: _stop_selection,
		UiActions.ATTACK_MOVE: _begin_attack_move,
		UiActions.DEPLOY: _deploy_selected,
		UiActions.HOME_BASE: center_on_base,
		UiActions.LAST_ALERT: _jump_to_alert,
	}


## Gibt einen Befehl für den lokalen Spieler aus (der einzige Befehlsweg der UI; siehe `_init`). Liefert, ob die Sim ihn annahm.
func issue(command: Dictionary) -> bool:
	return bool(_issue.call(command))


# ---------------------------------------------------------------- Modi

func mode_kind() -> InteractionMode.Kind:
	return mode.kind()


func reset_mode() -> void:
	mode = NormalMode.new(_mode_context)


## Startet das Platzieren eines fertigen Gebäudes; `still_ready: () -> bool`.
func start_placement(item: String, still_ready: Callable) -> void:
	mode = PlacementMode.new(_mode_context, item, still_ready)


## Schaltet ein Seitenleisten-Werkzeug (`Kind.SELL` oder `Kind.REPAIR`) um: gleiches Werkzeug nochmal = zurück in den Normalmodus.
func toggle_tool(tool: InteractionMode.Kind) -> void:
	if mode.kind() == tool:
		reset_mode()
	else:
		mode = StructureToolMode.new(_mode_context, tool)


# ---------------------------------------------------------------- Auswahl

## Wählt Entities: eigene Einheiten, sonst einzelne fremde Entity / Gebäude zur Ansicht, sonst leert es die Auswahl.
func select(entities: Array[Entity]) -> void:
	var own: Array[int] = []
	for e in entities:
		if e.owner == player and not e.is_building:
			own.append(e.id)
	if not own.is_empty():
		selection.set_ids(own)
		sounds.select()
	elif not entities.is_empty():
		selection.set_ids([entities[0].id])
		sounds.click()
	else:
		selection.clear()


# ---------------------------------------------------------------- pro Frame

func update(dt: float) -> void:
	_time += dt
	_scroller.update(dt, drag != null)
	_refresh_hover()
	if mode.expired():
		reset_mode()


func _refresh_hover() -> void:
	var tile := camera.screen_to_tile(input.x, input.y)
	var h := HoverInfo.new()
	h.tile = tile
	h.target = _visible_target(tile)
	h.shift = input.shift_down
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


## Platzierungsvorschau für die Weltansicht (null außerhalb des Platzierungsmodus oder abseits der Karte).
func placement_overlay() -> PlacementPreview:
	if not camera.contains_screen(input.x, input.y):
		return null
	return mode.placement(hover)


## Id der Entity unter dem Zeiger oder 0.
func hover_id() -> int:
	return hover.target.id if hover.target != null else 0


## Zeigerart für den Mauszeiger.
func cursor() -> StringName:
	var edge := _scroller.edge_cursor()
	if edge != &"":
		return edge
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
func handle(ev: UiInputEvent) -> bool:
	match ev.kind:
		UiInputEvent.Kind.POINTER_DOWN: return _pointer_down(ev)
		UiInputEvent.Kind.POINTER_MOVE: return _pointer_move(ev)
		UiInputEvent.Kind.POINTER_UP: return _pointer_up(ev)
		UiInputEvent.Kind.DOUBLE_CLICK: return _double_click(ev)
		UiInputEvent.Kind.CANCEL:
			drag = null
			return true
		UiInputEvent.Kind.PAN:
			camera.scroll_by(-ev.dx, -ev.dy)
			return true
		UiInputEvent.Kind.KEY_DOWN: return _key(ev)
	return false


func _pointer_down(ev: UiInputEvent) -> bool:
	if not camera.contains_screen(ev.x, ev.y):
		return false
	if ev.button == UiInputEvent.ButtonId.RIGHT:
		if not mode.on_cancel():
			selection.clear()
		return true
	if ev.button == UiInputEvent.ButtonId.LEFT:
		drag = DragState.new(ev.x, ev.y)
	return true


func _pointer_move(ev: UiInputEvent) -> bool:
	if drag == null:
		return false
	drag.x1 = maxf(0.0, minf(Layout.VIEW_W - 1.0, ev.x))
	drag.y1 = maxf(0.0, minf(Layout.VIEW_H - 1.0, ev.y))
	if not drag.active and mode.allows_drag_select() and Vector2(drag.x1 - drag.x0, drag.y1 - drag.y0).length() > DRAG_THRESHOLD:
		drag.active = true
	return true


func _pointer_up(ev: UiInputEvent) -> bool:
	if ev.button != UiInputEvent.ButtonId.LEFT or drag == null:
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


func _double_click(ev: UiInputEvent) -> bool:
	if not camera.contains_screen(ev.x, ev.y) or not mode.is_default():
		return false
	var t := _visible_target(camera.screen_to_tile(ev.x, ev.y))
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


func _key(ev: UiInputEvent) -> bool:
	if ev.action == UiActions.GROUP:
		if ev.ctrl or ev.shift:
			if selection.assign_group(ev.index) > 0:
				sounds.confirm()
		else:
			_recall(ev.index)
		return true
	if ev.action == UiActions.MENU:
		return mode.on_cancel()
	var handler: Callable = _hotkeys.get(ev.action, Callable())
	if not handler.is_valid():
		return false
	handler.call()
	return true


func _stop_selection() -> void:
	var ids: Array[int] = []
	for u in selection.own_units():
		ids.append(u.id)
	if not ids.is_empty():
		_issue.call({ "type": Protocol.Command.STOP, "ids": ids })
		sounds.ack_move()


func _begin_attack_move() -> void:
	if not selection.own_units().is_empty():
		mode = AttackMoveMode.new(_mode_context)


## Entfaltet das erste entfaltbare Fahrzeug der Auswahl (MBF); meldet einen Fehlklang, wenn hier kein Platz ist.
func _deploy_selected() -> void:
	for u in selection.own_units():
		if u.is_deployer:
			if world.can_deploy(u.id):
				_issue.call({ "type": Protocol.Command.DEPLOY, "id": u.id })
				sounds.ack_move()
			else:
				sounds.error()
			break


func _jump_to_alert() -> void:
	if has_alert:
		camera.center_on_tile(last_alert.x, last_alert.y)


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
