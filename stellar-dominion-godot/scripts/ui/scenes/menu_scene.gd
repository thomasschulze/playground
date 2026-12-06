class_name MenuScene
extends UiScene
## Gemeinsame Basis der Menüszenen: Sternenhintergrund, Widget-Gruppe, Zeichenebenen (Hintergrund < Planeten < Vordergrund)
## und die Standard-Ereigniskette „Widgets zuerst, dann die Szene“. Unterklassen füllen `_paint_background` und
## `_paint_foreground` und bauen ihre Widgets in `ui`.

const Z_PLANETS := 1
const Z_FOREGROUND := 5

var backdrop: Backdrop
var ui: WidgetGroup

var _background: DrawLayer
var _foreground: DrawLayer


func _init(scene_services: Services, backdrop_seed: int, drift: float, stars: int = 90) -> void:
	super._init(scene_services)
	backdrop = Backdrop.new(backdrop_seed, drift, stars)
	ui = WidgetGroup.new(scene_services.audio)
	_background = DrawLayer.new()
	_background.painter = _paint_background_layer
	add_child(_background)
	_foreground = DrawLayer.new()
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
		return true
	return on_unhandled_event(ev)


## Ereignis, das kein Widget verbraucht hat.
func on_unhandled_event(_ev: Dictionary) -> bool:
	return false


## Legt einen Knopf in die Widget-Gruppe.
func add_button(rect: Rect2i, label: String, on_click: Callable) -> UiButton:
	var b := UiButton.new(rect, label, on_click)
	ui.add(b)
	return b


## Fügt einen Planeten als Kind hinzu (zwischen Hintergrund und Vordergrund).
func add_planet(biome: String, size: int, opts: Dictionary = {}) -> PlanetSprite:
	var planet := PlanetSprite.new()
	planet.configure(biome, size, opts)
	planet.z_index = Z_PLANETS
	add_child(planet)
	return planet


## Legt den Planeten so, dass die linke obere Ecke seines Bildes (Scheibe plus Atmosphärenrand, wie `gfx.planet` im JS)
## auf `top_left` liegt, und dreht ihn auf `rotation` (in 96 Schritten gerastert).
static func place_planet(planet: PlanetSprite, top_left: Vector2, rotation: float) -> void:
	var span := float(PlanetSprite.span_for(planet.diameter))
	planet.position = top_left + Vector2(span, span) / 2.0
	planet.rotation_angle = quantize_rotation(rotation)


## Bildgröße (Kantenlänge) eines Planeten mit Durchmesser `size`.
static func planet_span(size: int) -> int:
	return PlanetSprite.span_for(size)


## Rasterung der Drehung wie `gfx.planet` im JS (96 Schritte je Umdrehung).
static func quantize_rotation(rotation: float) -> float:
	var step := GfxMath.js_round(fposmod(rotation, TAU) / TAU * 96.0)
	return float(step) / 96.0 * TAU
