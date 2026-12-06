class_name MenuScene
extends UiScene
## Gemeinsame Basis der Menüszenen: Sternenhintergrund, Widget-Gruppe, Zeichenebenen (Hintergrund < Planeten < Vordergrund)
## und die Standard-Ereigniskette „Widgets zuerst, dann die Szene“. Unterklassen füllen `_paint_background` und
## `_paint_foreground` und bauen ihre Widgets in `ui`.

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
	ui = WidgetGroup.new(scene_services.sounds)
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


func on_event(ev: Dictionary) -> bool:
	if ui.handle(ev):
		on_widget_handled(ev)
		return true
	if escape_target != &"" and String(ev.get("kind", "")) == "keydown" and String(ev.get("code", "")) == "Escape":
		services.scenes.go_to(escape_target)
		return true
	return on_unhandled_event(ev)


## Hook: Ein Widget hat das Ereignis verbraucht (z. B. um einen Hover-Zustand der Szene zurückzusetzen).
func on_widget_handled(_ev: Dictionary) -> void:
	pass


## Hook: Ereignis, das weder ein Widget noch `escape_target` verbraucht hat.
func on_unhandled_event(_ev: Dictionary) -> bool:
	return false


## Legt einen Knopf in die Widget-Gruppe.
func add_button(rect: Rect2i, label: String, on_click: Callable) -> UiButton:
	var b := UiButton.new(rect, label, on_click)
	ui.add(b)
	return b


## Fügt einen Planeten als Kind hinzu (zwischen Hintergrund und Vordergrund).
func add_planet(biome: String, size: int, opts: Dictionary = {}) -> PlanetSprite:
	var planet := PlanetSprite.create(biome, size, opts)
	planet.z_index = Z_PLANETS
	add_child(planet)
	return planet
