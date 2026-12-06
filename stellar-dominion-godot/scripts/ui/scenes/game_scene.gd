class_name GameScene
extends UiScene
## Das Schlachtfeld (Port von ui/scenes/GameScene.js): Weltansicht links, Seitenleiste rechts, dazu HUD, Nachrichten und
## Pausenmenü. Ablauf und Eingabe stecken im `GameScreenModel`; diese Szene verbindet es mit der Weltansicht und zeichnet.
## Parameter: `{ "missionId": int }`.

const Z_HUD := 1
const Z_SIDEBAR := 2
const Z_MENU := 3

var model: GameScreenModel
var world_view: WorldView

var _hud: HudView
var _sidebar_view: SidebarView
var _hud_layer: DrawLayerNode
var _sidebar_layer: DrawLayerNode
var _menu_layer: DrawLayerNode


func _init(scene_services: Services, params: Dictionary) -> void:
	super._init(scene_services)
	model = GameScreenModel.new(scene_services, int(params["missionId"]))
	world_view = WorldView.create(model.world, scene_services.sprites, scene_services.font)
	add_child(world_view)
	model.attach_view(world_view)
	_hud = HudView.new(scene_services.painter)
	_sidebar_view = SidebarView.new(scene_services.painter, scene_services.icons, scene_services.cursors, model.sidebar)
	_hud_layer = _add_layer(_paint_hud, Z_HUD)
	_sidebar_layer = _add_layer(_paint_sidebar, Z_SIDEBAR)
	_menu_layer = _add_layer(_paint_menu, Z_MENU)
	_refresh_view()


func _add_layer(painter: Callable, z: int) -> DrawLayerNode:
	var layer := DrawLayerNode.new()
	layer.painter = painter
	layer.z_index = z
	add_child(layer)
	return layer


func exit() -> void:
	model.shutdown()


func update(dt: float) -> void:
	super.update(dt)
	model.update(dt)
	_refresh_view()
	_hud_layer.queue_redraw()
	_sidebar_layer.queue_redraw()
	_menu_layer.queue_redraw()


## Kamera, Auswahl und Platzierung an die Weltansicht geben.
func _refresh_view() -> void:
	var options := {
		"player": GameScreenModel.PLAYER,
		"selection": model.selection.ids,
		"hover_id": model.controller.hover_id(),
		"placement": {} if model.is_halted() else model.controller.placement_overlay(),
	}
	world_view.set_view(Rect2(model.camera.view_pixels()), options)


func _paint_hud(canvas: CanvasItem) -> void:
	_hud.draw(canvas, model, time)


func _paint_sidebar(canvas: CanvasItem) -> void:
	_sidebar_view.draw(canvas, model.sidebar)
	if not model.pause_menu.is_open:
		_sidebar_view.draw_tooltip(canvas, model.sidebar)


func _paint_menu(canvas: CanvasItem) -> void:
	if model.pause_menu.is_open:
		model.pause_menu.draw(canvas)


func bind_input(mapper: InputMapper) -> void:
	model.bind_input(mapper)


func unbind_input(mapper: InputMapper) -> void:
	model.unbind_input(mapper)


func on_event(ev: Dictionary) -> bool:
	return model.pre_handle(ev)


func cursor() -> StringName:
	return model.cursor()
