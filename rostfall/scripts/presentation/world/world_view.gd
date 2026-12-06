class_name WorldView
extends Control
## Die Welt als Pixelbild (Renderer in JS): ein SubViewport in virtueller Auflösung, ganzzahlig hochskaliert (2–4×, `floor(W/580)`).
## Besitzt Kamera, Gelände, Entitäten, Overlays, Effekte, Licht, Nebel, Wetter und Weltbeschriftungen und reagiert auf `GameEvents`.
## Spiellogik gibt es hier nicht; die Ansicht liest nur `Game`/`Level`/`Actor`.
##
## Ebenen von unten nach oben (Szenenbaum in `_build`):
##   Back (Kamera-Versatz): Terrain, Ground, Overlay, Entities, Fx → LightComposite → Fog → Front (Kamera-Versatz): Glow, WorldUi → Weather → Post.

const TILE := Const.TILE
const TERRAIN_SHADER := preload("res://assets/shaders/terrain.gdshader")
const COMPOSITE_SHADER := preload("res://assets/shaders/light_composite.gdshader")
const POST_SHADER := preload("res://assets/shaders/post.gdshader")
const DEFAULT_BLOOM := 0.1
const RAIN_BIOMES: Array[String] = ["lager", "ruinen"]

signal level_baked(level: Level, millis: int)

var game: Game
var atlas: ArtAtlas
var overlay_state: OverlayState
var effects := Effects.new()
## Ganzzahlige Bildschirmpixel pro Weltpixel (2–4) und daraus die Skalierung in Oberflächeneinheiten (ui_factor kann gebrochen sein).
var scale_factor := 2
var ui_scale := 2.0
var vw := 640
var vh := 360
var camera := CameraRig.new()
var camera_px := Vector2.ZERO
var last_bake_ms := 0
var level: Level

var overlay: OverlayLayer
var entities: EntityLayer
var fog: FogLayer
var lighting: LightingLayer

var _container := SubViewportContainer.new()
var _viewport := SubViewport.new()
var _back := Node2D.new()
var _front := Node2D.new()
var _terrain := Sprite2D.new()
var _terrain_mat := ShaderMaterial.new()
var _terrain_image: Image
var _terrain_tex: ImageTexture
var _baker: TerrainBaker
var _ground: GroundLayer
var _fx_layer: FxLayer
var _glow: GlowLayer
var _ui: WorldUiLayer
var _weather := WeatherLayer.new()
var _composite := ColorRect.new()
var _post := ColorRect.new()
var _post_mat := ShaderMaterial.new()
var _composite_mat := ShaderMaterial.new()
var _events: WorldEvents
var _scope := SignalScope.new()
var _stamp_rng := RandomNumberGenerator.new()
var _viewport_size := Vector2i.ZERO


func _init(p_game: Game, p_atlas: ArtAtlas, p_state: OverlayState) -> void:
	game = p_game
	atlas = p_atlas
	overlay_state = p_state
	_baker = TerrainBaker.new(atlas)
	_stamp_rng.randomize()
	mouse_filter = Control.MOUSE_FILTER_IGNORE
	_build()
	_events = WorldEvents.new(game, entities, effects, stamp)
	_scope.bind(game.events.levelchanged, _on_level_changed)
	_scope.bind(effects.thunder, _on_thunder)


func _exit_tree() -> void:
	if _events != null:
		_events.unbind()
	_scope.release()


func _build() -> void:
	_container.stretch = true
	_container.mouse_filter = Control.MOUSE_FILTER_IGNORE
	_container.texture_filter = CanvasItem.TEXTURE_FILTER_NEAREST
	add_child(_container)
	_viewport.transparent_bg = false
	_viewport.canvas_item_default_texture_filter = Viewport.DEFAULT_CANVAS_ITEM_TEXTURE_FILTER_NEAREST
	_viewport.render_target_update_mode = SubViewport.UPDATE_ALWAYS
	_viewport.handle_input_locally = false
	_container.add_child(_viewport)
	entities = EntityLayer.new(atlas, effects)
	lighting = LightingLayer.new(effects, entities)
	add_child(lighting)
	_viewport.add_child(_back)
	_viewport.add_child(_composite)
	_ground = GroundLayer.new(atlas, effects)
	overlay = OverlayLayer.new(effects, overlay_state)
	_fx_layer = FxLayer.new(effects)
	_terrain.centered = false
	_terrain_mat.shader = TERRAIN_SHADER
	_terrain.material = _terrain_mat
	for n: Node in [_terrain, _ground, overlay, entities, _fx_layer]:
		_back.add_child(n)
	_composite_mat.shader = COMPOSITE_SHADER
	_composite_mat.set_shader_parameter("light_tex", lighting.get_texture())
	_composite.material = _composite_mat
	_composite.mouse_filter = Control.MOUSE_FILTER_IGNORE
	fog = FogLayer.new()
	_viewport.add_child(fog)
	_viewport.add_child(_front)
	_glow = GlowLayer.new(atlas, effects, entities)
	_ui = WorldUiLayer.new(atlas, effects, entities, overlay_state)
	_front.add_child(_glow)
	_front.add_child(_ui)
	_viewport.add_child(_weather)
	_post_mat.shader = POST_SHADER
	_post.material = _post_mat
	_post.mouse_filter = Control.MOUSE_FILTER_IGNORE
	_viewport.add_child(_post)


# ------------------------------------------------------------------------------- Größe

## `window_size`: echte Fensterpixel. `ui_factor`: Fensterpixel pro Oberflächeneinheit (Stretch-Modus canvas_items, fraktional möglich).
## `zoom`: 0 = automatisch (Fensterbreite / 580), sonst fester Faktor 2–4. Das Weltbild wird immer ganzzahlig auf Fensterpixel
## vergrößert (kein Flimmern), unabhängig von der UI-Größe.
func resize_to(window_size: Vector2i, ui_factor: float = 1.0, zoom: int = 0) -> void:
	scale_factor = clampi(zoom, 2, 4) if zoom > 0 else maxi(2, mini(4, window_size.x / 580))
	vw = ceili(float(window_size.x) / scale_factor)
	vh = ceili(float(window_size.y) / scale_factor)
	ui_scale = scale_factor / maxf(ui_factor, 0.01)
	size = Vector2(window_size) / maxf(ui_factor, 0.01)
	_container.size = Vector2(vw, vh)
	_container.stretch_shrink = 1
	_container.scale = Vector2.ONE * ui_scale
	for r: ColorRect in [_composite, fog, _post]:
		r.position = Vector2.ZERO
		r.size = Vector2(vw, vh)
	_post_mat.set_shader_parameter("view_size", Vector2(vw, vh))
	lighting.configure(vw, vh)
	_weather.configure(vw, vh)


# ------------------------------------------------------------------------------- Level

func _on_thunder() -> void:
	game.events.sfx.emit("thunder")


func _on_level_changed(p: Dictionary) -> void:
	load_level(p["level"])


## Option „Weniger Effekte“: kein Bloom, kein Regen, kein Wackeln, keine Blitze, halb so viele Partikel.
func set_reduced_effects(on: bool) -> void:
	effects.reduced = on
	_composite_mat.set_shader_parameter("bloom", 0.0 if on else DEFAULT_BLOOM)


## Baut Ansicht und Gelände eines Levels neu auf (Renderer.loadLevel). Misst die Bake-Zeit in `last_bake_ms`.
func load_level(lv: Level) -> void:
	level = lv
	effects.reset()
	entities.load_level(lv)
	_ground.set_level(lv)
	overlay.set_level(lv)
	overlay_state.clear_all()
	_glow.set_level(lv)
	_ui.set_level(lv, game.player)
	fog.set_level(lv)
	lighting.set_level(lv)
	var t0 := Time.get_ticks_msec()
	_terrain_image = _baker.bake(lv)
	_terrain_tex = ImageTexture.create_from_image(_terrain_image)
	_terrain.texture = _terrain_tex
	_terrain_mat.set_shader_parameter("variation", TerrainBaker.variation_texture(lv))
	last_bake_ms = Time.get_ticks_msec() - t0
	var rain := RAIN_BIOMES.has(lv.biome)
	effects.rain_enabled = rain
	camera.snap_to(Vector2i(game.player.x, game.player.y), vw, vh)
	level_baked.emit(lv, last_bake_ms)


## Dauerhafte Spur (Blut, Schrott) ins Gelände stempeln.
func stamp(kind: String, tx: int, ty: int) -> void:
	if _terrain_image == null:
		return
	TerrainBaker.stamp(_terrain_image, kind, tx, ty, _stamp_rng)
	_terrain_tex.update(_terrain_image)


# ------------------------------------------------------------------------------- Frame

func _process(dt: float) -> void:
	if level == null or game.player == null:
		return
	effects.update(dt)
	entities.update(dt, effects.time)
	effects.ambient(level, camera.pos, vw, vh, dt)
	var pv := entities.ensure_view(game.player)
	camera.follow(Vector2(pv.px, pv.py), vw, vh, level, dt)
	camera_px = camera.pixel_position(effects.shake, effects.rand)
	_back.position = -camera_px
	_front.position = -camera_px
	_glow.view_rect = Rect2(camera_px, Vector2(vw, vh))
	fog.update(dt, camera_px)
	lighting.update(camera_px, pv)
	_weather.advance(dt, effects.raining())
	var pl := game.player
	_post_mat.set_shader_parameter("hurt", effects.hurt_flash)
	var low := 0.0
	if pl.alive and float(pl.hp) / float(pl.max_hp) < 0.3:
		low = (0.12 + 0.08 * sin(effects.time * 5.0)) * 2.0
	_post_mat.set_shader_parameter("low_hp", low)


# ------------------------------------------------------------------------------- Hilfen für die Eingabe

## Kachel unter einer Position im Control-Koordinatensystem dieses Knotens.
func screen_to_tile(local_pos: Vector2) -> Vector2i:
	var world := local_pos / ui_scale + camera_px
	return Vector2i(floori(world.x / TILE), floori(world.y / TILE))


func tile_to_screen(tx: int, ty: int) -> Vector2:
	return (Vector2((tx + 0.5) * TILE, (ty + 0.5) * TILE) - camera_px) * ui_scale


## Aktuelles Bild der Welt (für Screenshots).
func capture() -> Image:
	return _viewport.get_texture().get_image()
