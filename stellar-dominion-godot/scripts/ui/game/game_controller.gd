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

## Wirkung eines Klicks auf eine Bauoption der Seitenleiste (Rückgabe von `click_build_option`).
enum BuildClick { NONE, ERROR, BUILD, CANCEL, PLACE }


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


var mode: InteractionMode
var drag: DragState = null
var hover: HoverInfo = HoverInfo.new()
## Position des letzten Alarms (Leertaste springt dorthin); `has_alert` sagt, ob es einen gibt
var has_alert: bool = false
var last_alert: Vector2 = Vector2.ZERO

var _world: SimView
var _player: int
var _camera: Camera
var _selection: Selection
var _sounds: UiSounds
var _announcer: Announcer
var _input: InputState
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
	_world = sel.world
	_player = sel.player
	_camera = view_camera
	_selection = sel
	_sounds = ports.sounds
	_announcer = ports.announcer
	_input = ports.input
	_issue = issue_command
	_scroller = CameraScroller.new(view_camera, ports.input, ports.settings)
	_mode_context = ModeContext.new(_world, _player, sel, _sounds, _announcer, issue_command)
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
	assert(tool == InteractionMode.Kind.SELL or tool == InteractionMode.Kind.REPAIR, "toggle_tool: nur SELL oder REPAIR")
	if mode.kind() == tool:
		reset_mode()
	else:
		mode = SellMode.new(_mode_context) if tool == InteractionMode.Kind.SELL else RepairMode.new(_mode_context)


## Wirkung eines Klicks auf eine Bauoption der Seitenleiste (Port der Klickwirkung aus Sidebar.js): Links baut oder beginnt das
## Platzieren eines fertigen Gebäudes, Rechts bricht den Bau ab. Befehle, Klänge, Ansagen und der Platzierungsmodus laufen hier.
func click_build_option(option: BuildOption, button: UiInputEvent.ButtonId) -> BuildClick:
	var item := option.item
	if button == UiInputEvent.ButtonId.RIGHT:
		if option.is_queued():
			issue(UiCommands.cancel(item))
			_announcer.announce(VoiceLines.CANCELLED)
			return BuildClick.CANCEL
		return BuildClick.NONE
	if button != UiInputEvent.ButtonId.LEFT:
		return BuildClick.NONE
	if not option.prerequisites_met:
		_sounds.error()
		return BuildClick.ERROR
	if option.ready:
		_sounds.click()
		start_placement(item, func() -> bool: return _structure_ready(item))
		return BuildClick.PLACE
	if not option.can_queue:
		_sounds.error()
		return BuildClick.ERROR
	_sounds.click()
	issue(UiCommands.build(item))
	return BuildClick.BUILD


## Wartet das fertige Gebäude `item` noch auf Platzierung? (Für `PlacementMode.still_ready`.)
func _structure_ready(item: String) -> bool:
	for o in _world.build_options(_player):
		if o.item == item and o.ready:
			return true
	return false


# ---------------------------------------------------------------- Auswahl

## Wählt Entities: eigene Einheiten, sonst einzelne fremde Entity / Gebäude zur Ansicht, sonst leert es die Auswahl.
func select(entities: Array[Entity]) -> void:
	var own: Array[int] = []
	for e in entities:
		if e.owner == _player and not e.is_building:
			own.append(e.id)
	if not own.is_empty():
		_selection.set_ids(own)
		_sounds.select()
	elif not entities.is_empty():
		_selection.set_ids([entities[0].id])
		_sounds.click()
	else:
		_selection.clear()


# ---------------------------------------------------------------- pro Frame

func update(dt: float) -> void:
	_time += dt
	_scroller.update(dt, drag != null)
	_refresh_hover()
	if mode.expired():
		reset_mode()


func _refresh_hover() -> void:
	var tile := _camera.screen_to_tile(_input.x, _input.y)
	var h := HoverInfo.new()
	h.tile = tile
	h.target = _visible_target(tile)
	h.shift = _input.shift_down
	hover = h


## Entity unter dem Zeiger, die der Spieler sehen darf.
func _visible_target(tile: Vector2) -> Entity:
	var e := _world.pick(tile.x, tile.y)
	return e if e != null and _world.can_see(_player, e) else null


## Platzierungsvorschau für die Weltansicht (null außerhalb des Platzierungsmodus oder abseits der Karte).
func placement_overlay() -> PlacementPreview:
	if not _camera.contains_screen(_input.x, _input.y):
		return null
	return mode.placement(hover)


## Id der Entity unter dem Zeiger oder 0.
func hover_id() -> int:
	return hover.target.id if hover.target != null else 0


## Zeigerart für den Mauszeiger.
func cursor() -> UiCursors.Kind:
	if _scroller.has_edge_cursor():
		return _scroller.edge_cursor()
	if not _camera.contains_screen(_input.x, _input.y):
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
			_camera.scroll_by(-ev.dx, -ev.dy)
			return true
		UiInputEvent.Kind.KEY_DOWN: return _key(ev)
	return false


func _pointer_down(ev: UiInputEvent) -> bool:
	if not _camera.contains_screen(ev.x, ev.y):
		return false
	if ev.button == UiInputEvent.ButtonId.RIGHT:
		if not mode.on_cancel():
			_selection.clear()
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
		var a := _camera.screen_to_tile(minf(d.x0, d.x1), minf(d.y0, d.y1))
		var b := _camera.screen_to_tile(maxf(d.x0, d.x1), maxf(d.y0, d.y1))
		var units: Array[Entity] = []
		var combat: Array[Entity] = []
		for u in _world.units_in_rect(a.x, a.y, b.x, b.y, _player):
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
	if not _camera.contains_screen(ev.x, ev.y) or not mode.is_default():
		return false
	var t := _visible_target(_camera.screen_to_tile(ev.x, ev.y))
	if t == null or t.owner != _player or t.is_building:
		return false
	var a := _camera.screen_to_tile(0.0, 0.0)
	var b := _camera.screen_to_tile(Layout.VIEW_W, Layout.VIEW_H)
	var same: Array[Entity] = []
	for u in _world.units_in_rect(a.x, a.y, b.x, b.y, _player):
		if u.type == t.type:
			same.append(u)
	select(same)
	return true


func _key(ev: UiInputEvent) -> bool:
	if ev.action == UiActions.GROUP:
		if ev.ctrl or ev.shift:
			if _selection.assign_group(ev.index) > 0:
				_sounds.confirm()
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
	for u in _selection.own_units():
		ids.append(u.id)
	if not ids.is_empty():
		_issue.call(UiCommands.stop(ids))
		_sounds.ack_move()


func _begin_attack_move() -> void:
	if not _selection.own_units().is_empty():
		mode = AttackMoveMode.new(_mode_context)


## Entfaltet das erste entfaltbare Fahrzeug der Auswahl (MBF); meldet einen Fehlklang, wenn hier kein Platz ist.
func _deploy_selected() -> void:
	for u in _selection.own_units():
		if u.is_deployer:
			if _world.can_deploy(u.id):
				_issue.call(UiCommands.deploy(u.id))
				_sounds.ack_move()
			else:
				_sounds.error()
			break


func _jump_to_alert() -> void:
	if has_alert:
		_camera.center_on_tile(last_alert.x, last_alert.y)


func _recall(n: int) -> void:
	var units := _selection.recall_group(n)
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
		_camera.center_on_tile(cx / units.size(), cy / units.size())
	else:
		_sounds.select()


func center_on_base() -> void:
	var c := _world.base_center(_player)
	_camera.center_on_tile(c.x, c.y)


## Merkt sich die Position des letzten Alarms (Leertaste springt dorthin).
func note_alert(x: float, y: float) -> void:
	has_alert = true
	last_alert = Vector2(x, y)
