class_name MenuScene
extends UiScene
## Gemeinsame Basis der Menüszenen: Sternenhintergrund, Widget-Gruppe, Zeichenebenen (Hintergrund < Planeten < Vordergrund)
## und die Standard-Ereigniskette „offenes modales Fenster, Widgets, Esc-Ziel, Szene“. Unterklassen füllen `_paint_background` und
## `_paint_foreground`, bauen ihre Widgets in `ui` und können ein modales Fenster anmelden (`_modal_group`, `_is_modal_open`,
## `_handle_modal`): Solange es offen ist, bekommt es allein die Eingabe, die Widgets in `ui` sehen nichts.

const Z_PLANETS := 1
const Z_FOREGROUND := 5

var backdrop: Backdrop
var ui: WidgetGroup
## Szene, zu der Esc zurückführt (leer = Esc ohne Wirkung); die Basis wertet es nach den Widgets aus.
var escape_target: StringName = &""

var _background: DrawLayerNode
var _foreground: DrawLayerNode


func _init(scene_services: Services, backdrop_seed: int, drift: float, stars: int = 90) -> void:
	super._init(scene_services)
	backdrop = Backdrop.new(backdrop_seed, drift, stars)
	ui = WidgetGroup.new(scene_services.ports.sounds)
	_background = DrawLayerNode.new()
	_background.painter = _paint_background_layer
	add_child(_background)
	_foreground = DrawLayerNode.new()
	_foreground.painter = _paint_foreground
	_foreground.z_index = Z_FOREGROUND
	add_child(_foreground)


func update(dt: float) -> void:
	super.update(dt)
	backdrop.update(dt)
	ui.update(dt)
	var modal := _modal_group()
	if modal != null:
		modal.update(dt)
	_background.queue_redraw()
	_foreground.queue_redraw()


## Zeichnet Sternenfeld, dann den szenenspezifischen Hintergrund.
func _paint_background_layer(canvas: CanvasItem) -> void:
	backdrop.draw(canvas)
	_paint_background(canvas)


## Szenenspezifischer Hintergrund (über den Sternen, unter den Planeten).
func _paint_background(_canvas: CanvasItem) -> void:
	pass


## Vordergrund (über den Planeten): Beschriftungen, Panels, Widgets.
func _paint_foreground(_canvas: CanvasItem) -> void:
	pass


func on_event(ev: UiInputEvent) -> bool:
	if _is_modal_open():
		return _handle_modal(ev)
	if ui.handle(ev):
		on_widget_handled(ev)
		return true
	if escape_target != &"" and ev.kind == UiInputEvent.Kind.KEY_DOWN and ev.key == KEY_ESCAPE:
		services.ports.scenes.go_to(escape_target)
		return true
	return on_unhandled_event(ev)


## Hook: Widgets des modalen Fensters der Szene (null = die Szene hat keines). Die Basis rückt sie mit der Szene vor.
func _modal_group() -> WidgetGroup:
	return null


## Hook: Ist das modale Fenster (oder eine ähnliche Sperre) gerade offen? Dann geht jedes Ereignis nur an `_handle_modal`.
func _is_modal_open() -> bool:
	return false


## Hook: Eingabe bei offenem modalen Fenster. Liefert true, wenn verbraucht; Standard: die Widgets der Modalgruppe.
func _handle_modal(ev: UiInputEvent) -> bool:
	var modal := _modal_group()
	return modal != null and modal.handle(ev)


## Hook: Ein Widget hat das Ereignis verbraucht (z. B. um einen Hover-Zustand der Szene zurückzusetzen).
func on_widget_handled(_ev: UiInputEvent) -> void:
	pass


## Hook: Ereignis, das weder ein Widget noch `escape_target` verbraucht hat.
func on_unhandled_event(_ev: UiInputEvent) -> bool:
	return false


## Legt einen Knopf in die Widget-Gruppe.
func add_button(rect: Rect2i, label: String, on_click: Callable) -> UiButton:
	var b := UiButton.new(rect, label, on_click)
	ui.add(b)
	return b


## Fügt einen Planeten als Kind hinzu (zwischen Hintergrund und Vordergrund).
func add_planet(biome: String, size: int, options: PlanetOptions = null) -> PlanetSprite:
	var planet := PlanetSprite.create(biome, size, options)
	planet.z_index = Z_PLANETS
	add_child(planet)
	return planet
