class_name WorldView
extends Node2D
## Zeichnet das Read-Model einer Welt (Port von gfx/world/WorldRenderer.js): Gelände, Flüssigkeiten, Kristalle,
## Gebäude, Einheiten, Geschosse, Flieger, Partikel, Nebel, Auswahl- und Platzierungs-Overlays.
## Schichten (Kindknoten in Zeichenreihenfolge): Gelände+Spuren → Flüssigkeit → Objekte+Effekte → Nebel → Overlays.
## Die Welt wird nie verändert; Effekte entstehen aus Sim-Ereignissen (`handle_event`) und Einheitenzuständen.
##
## `WorldView` selbst verwaltet nur die Ebenen, das Culling und die Tiefensortierung (Y); gezeichnet wird von kleinen
## Zeichnern mit gemeinsamer Schnittstelle (`EntityRenderer`: `BuildingRenderer`, `UnitRenderer`, `AirUnitRenderer`,
## `OverlayRenderer`; dazu `CrystalFieldRenderer`, `ProjectileRenderer`), die Gelände-Dateien lädt `TerrainAssets`.
## Erzeugung über `WorldView.create(...)`.

const TILE := Const.TILE
const DEFAULT_VIEW_SIZE := Vector2(496, 360)

var world: SimView
var bank: SpriteBank
var font: PixelFont
var minimap: Minimap
var effects: EffectsSystem
var crystal_key: String
var biome_key: String
## Animationszeit in Sekunden (läuft über `advance`).
var time: float:
	get:
		return _ctx.time

var _terrain: TerrainAssets
var _ctx: RenderContext
var _decals: DecalLayer
var _fog: FogLayer
var _event_effects: EventEffects
var _ambient: AmbientEmitters
var _buildings: BuildingRenderer
var _ground_units: UnitRenderer
var _air_units: AirUnitRenderer
var _overlay: OverlayRenderer
var _crystals: CrystalFieldRenderer
var _projectiles: ProjectileRenderer
var _layers: Array[DrawLayerNode] = []
var _placement: PlacementPreview = null
var _items: Array[Dictionary] = []
var _air: Array[Unit] = []


## Erzeugt eine sofort benutzbare Weltansicht: lädt die Geländedateien der Mission von `sim`.
## `view_size`: Größe des sichtbaren Spielfelds in Pixeln (Standard 496×360).
## Fehlen die Geländedateien, meldet die Funktion `push_error` und liefert `null` (in jedem Build gleich).
static func create(sim: SimView, sprite_bank: SpriteBank, pixel_font: PixelFont, view_size: Vector2 = DEFAULT_VIEW_SIZE) -> WorldView:
	var terrain := TerrainAssets.load_mission(sim.mission.id)
	if terrain == null:
		push_error("Geländedateien der Mission %d fehlen" % sim.mission.id)
		return null
	return WorldView.new(sim, sprite_bank, pixel_font, terrain, view_size)


## Alle Abhängigkeiten werden übergeben; Tests können eigene `TerrainAssets` einsetzen.
func _init(sim: SimView, sprite_bank: SpriteBank, pixel_font: PixelFont, terrain: TerrainAssets, view_size: Vector2 = DEFAULT_VIEW_SIZE) -> void:
	world = sim
	bank = sprite_bank
	font = pixel_font
	_terrain = terrain
	crystal_key = terrain.crystal_key
	biome_key = terrain.biome_key
	bank.set_biome(biome_key)
	_ctx = RenderContext.new(sim, bank, crystal_key)
	_ctx.view.size = view_size
	_decals = DecalLayer.new(terrain.base.get_width(), terrain.base.get_height())
	minimap = Minimap.new(sim, terrain.minimap_colors, crystal_key)
	_fog = FogLayer.new(sim.map)
	effects = EffectsSystem.new(bank, font, _decals)
	effects.can_decal = _can_decal
	_event_effects = EventEffects.new(effects, sim)
	_ambient = AmbientEmitters.new(effects, sim, bank)
	_buildings = BuildingRenderer.new(_ctx)
	_ground_units = UnitRenderer.new(_ctx)
	_air_units = AirUnitRenderer.new(_ctx)
	_overlay = OverlayRenderer.new(_ctx)
	_crystals = CrystalFieldRenderer.new(_ctx)
	_projectiles = ProjectileRenderer.new(_ctx)
	var painters: Array[Callable] = [_paint_terrain, _paint_liquid, _paint_objects, _paint_fog, _paint_overlays]
	for painter in painters:
		var layer := DrawLayerNode.new()
		layer.painter = painter
		add_child(layer)
		_layers.append(layer)
	if terrain.has_liquid():
		_layers[1].material = terrain.liquid_material
	_layers[3].material = _fog.material


func _can_decal(px: float, py: float) -> bool:
	var tx := floori(px / TILE)
	var ty := floori(py / TILE)
	var map := world.map
	if tx < 0 or ty < 0 or tx >= map.w or ty >= map.h:
		return false
	return map.terrain[ty * map.w + tx] != TerrainDefs.LIQUID


# ------------------------------------------------------------ Effekte und Zeit

## Kosmetische Effekte für ein Sim-Ereignis (CONTRACT §3).
func handle_event(ev: Dictionary) -> void:
	_event_effects.handle(ev)


## Partikel, verzögerte Effekte, Ambient-Emitter und Minimap-Takt vorrücken.
func advance(dt: float) -> void:
	_ctx.time += dt
	minimap.update(dt)
	_event_effects.update(dt)
	_ambient.update(dt, _ctx.color_of, crystal_key)
	effects.update(dt)


## Setzt Kamera und Zeichenoptionen und löst ein Neuzeichnen aus (die Zeit kommt über `advance`).
## `view_pixels`: Kamerarechteck in Weltpixeln; `options`: Betrachter, Auswahl, Hover und Platzierung (Vorgabe: nichts davon).
func set_view(view_pixels: Rect2, options: ViewOptions = null) -> void:
	var opts := options if options != null else ViewOptions.new()
	_ctx.view = _clamp_view(view_pixels)
	_ctx.player = opts.player
	_ctx.selection = opts.selection
	_ctx.hover_id = opts.hover_id
	_ctx.show_health_all = opts.show_health_all
	_placement = opts.placement
	for layer in _layers:
		layer.queue_redraw()


func _clamp_view(v: Rect2) -> Rect2:
	var map := world.map
	var mw := float(map.w * TILE)
	var mh := float(map.h * TILE)
	var w := minf(v.size.x, mw)
	var h := minf(v.size.y, mh)
	return Rect2(clampf(v.position.x, 0.0, mw - w), clampf(v.position.y, 0.0, mh - h), w, h)


# ------------------------------------------------------------ Schichten

func _paint_terrain(c: CanvasItem) -> void:
	var view := _ctx.view
	var origin := _ctx.origin()
	var src := Rect2(Vector2(origin), view.size)
	c.draw_texture_rect_region(_terrain.base, Rect2(Vector2.ZERO, view.size), src)
	c.draw_texture_rect_region(_decals.texture, Rect2(Vector2.ZERO, view.size), src)


func _paint_liquid(c: CanvasItem) -> void:
	if not _terrain.has_liquid():
		return
	var origin := _ctx.origin()
	_terrain.liquid_material.set_shader_parameter("view_origin", Vector2(origin))
	_terrain.liquid_material.set_shader_parameter("frame", int(_ctx.time * 6.0) % 8)
	c.draw_texture_rect_region(_terrain.liquid_mask, Rect2(Vector2.ZERO, _ctx.view.size), Rect2(Vector2(origin), _ctx.view.size))


func _paint_fog(c: CanvasItem) -> void:
	if _ctx.player >= world.players.size():
		return
	_fog.refresh(world.players[_ctx.player].fog)
	_fog.set_view_origin(Vector2(_ctx.origin()))
	c.draw_rect(Rect2(Vector2.ZERO, _ctx.view.size), Color.WHITE)


func _paint_objects(c: CanvasItem) -> void:
	var origin := _ctx.origin()
	_crystals.draw(c, origin)
	_collect_visible(origin)
	_items.sort_custom(func(a: Dictionary, b: Dictionary) -> bool:
		return float(a["n"]) < float(b["n"]) if a["y"] == b["y"] else float(a["y"]) < float(b["y"]))
	for it in _items:
		var e: Entity = it["e"]
		if e.is_building:
			_buildings.draw(c, e, origin)
		else:
			_ground_units.draw(c, e, origin)
	_projectiles.draw(c, origin)
	_air.sort_custom(func(a: Unit, b: Unit) -> bool: return a.y < b.y)
	for u in _air:
		_air_units.draw_shadow(c, u, origin)
	for u in _air:
		_air_units.draw(c, u, origin)
	effects.draw(c, Rect2(Vector2(origin), _ctx.view.size), _ctx.player)


func _paint_overlays(c: CanvasItem) -> void:
	var origin := _ctx.origin()
	for it in _items:
		_overlay.draw(c, it["e"], origin)
	for u in _air:
		_overlay.draw(c, u, origin)
	if _placement != null:
		_overlay.draw_placement(c, _placement, origin)


## Culling und Fog-Sichtbarkeit: füllt `_items` (Gebäude und Bodeneinheiten, später nach Y sortiert) und `_air` (Flieger).
func _collect_visible(origin: Vector2i) -> void:
	var map := world.map
	var vw := _ctx.view.size.x
	var vh := _ctx.view.size.y
	var fog := world.players[_ctx.player].fog if _ctx.player < world.players.size() else null
	_items.clear()
	_air.clear()
	for b in world.buildings:
		if float(b.tx * TILE) > origin.x + vw + 8.0 or float((b.tx + b.w) * TILE) < origin.x - 8.0 \
				or float(b.ty * TILE) > origin.y + vh + 70.0 or float((b.ty + b.h) * TILE) < origin.y - 8.0:
			continue
		if not _ctx.is_friendly(b.owner) and fog != null:
			var ex := mini(map.w - 1, b.tx + (b.w >> 1))
			var ey := mini(map.h - 1, b.ty + (b.h >> 1))
			if fog.explored[ey * map.w + ex] == 0:
				continue
		_items.append({ "y": float(b.ty * TILE) if b.is_walkable else float((b.ty + b.h) * TILE - 1), "e": b, "n": _items.size() })
	for u in world.units:
		var sx := u.x * TILE - origin.x
		var sy := u.y * TILE - origin.y
		if sx < -60.0 or sy < -90.0 or sx > vw + 60.0 or sy > vh + 60.0:
			continue
		var tx := clampi(floori(u.x), 0, map.w - 1)
		var ty := clampi(floori(u.y), 0, map.h - 1)
		if not _ctx.is_friendly(u.owner) and fog != null and fog.visible[ty * map.w + tx] == 0:
			continue
		if u.z > 0.05 or UnitVisuals.unit_visual(u.type)["flying"]:
			_air.append(u)
		else:
			_items.append({ "y": u.y * TILE, "e": u, "n": _items.size() })
