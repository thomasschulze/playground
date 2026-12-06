class_name WorldView
extends Node2D
## Zeichnet das Read-Model einer Welt (Port von gfx/world/WorldRenderer.js): Gelände, Flüssigkeiten, Kristalle,
## Gebäude, Einheiten, Geschosse, Flieger, Partikel, Nebel, Auswahl- und Platzierungs-Overlays.
## Schichten (Kindknoten in Zeichenreihenfolge): Gelände+Spuren → Flüssigkeit → Objekte+Effekte → Nebel → Overlays.
## Die Welt wird nie verändert; Effekte entstehen aus Sim-Ereignissen (`handle_event`) und Einheitenzuständen.

const TILE := Const.TILE


class Layer extends Node2D:
	var painter: Callable

	func _draw() -> void:
		if painter.is_valid():
			painter.call(self)


var world: SimulationApi
var bank: SpriteBank
var font: PixelFont
var minimap: Minimap
var effects: EffectsSystem
var crystal_key := "cyan"
var biome_key := "desert"
var time := 0.0

var _terrain_tex: Texture2D
var _decals: DecalLayer
var _liquid_mask: Texture2D
var _liquid_mat: ShaderMaterial
var _fog: FogLayer
var _event_effects: EventEffects
var _ambient: AmbientEmitters
var _layers: Array[Layer] = []
var _fog_layer: Layer
var _liquid_layer: Layer

var _view := Rect2(0, 0, 496, 360)
var _player := 0
var _selection: Dictionary = {}
var _hover_id := 0
var _placement: Dictionary = {}
var _show_health_all := false
var _items: Array[Dictionary] = []
var _air: Array[Unit] = []
var _wall_keys: Dictionary = {}
var _wall_tick := -1


## `view_size`: Größe des sichtbaren Spielfelds in Pixeln (Standard 496×360).
func setup(sim: SimulationApi, sprite_bank: SpriteBank, pixel_font: PixelFont, view_size: Vector2 = Vector2(496, 360)) -> void:
	world = sim
	bank = sprite_bank
	font = pixel_font
	_view.size = view_size
	var dir := "res://assets/terrain/m%d" % sim.mission.id
	var meta: Dictionary = JSON.parse_string(FileAccess.get_file_as_string(dir + "/meta.json"))
	crystal_key = String(meta["crystalKey"])
	biome_key = String(meta["biome"])
	bank.set_biome(biome_key)
	_terrain_tex = load(dir + "/base.png") as Texture2D
	_decals = DecalLayer.new(_terrain_tex.get_width(), _terrain_tex.get_height())
	var base_colors := (load(dir + "/minimap.png") as Texture2D).get_image()
	minimap = Minimap.new(sim, base_colors, crystal_key)
	if ResourceLoader.exists(dir + "/liquid_mask.png"):
		_liquid_mask = load(dir + "/liquid_mask.png") as Texture2D
		_liquid_mat = ShaderMaterial.new()
		_liquid_mat.shader = load("res://scripts/gfx/shaders/liquid.gdshader") as Shader
		_liquid_mat.set_shader_parameter("pattern", load("res://assets/terrain/liquid_%s.png" % String(meta["liquidKind"])))
	_fog = FogLayer.new(sim.map)
	effects = EffectsSystem.new(bank, font, _decals)
	effects.can_decal = _can_decal
	_event_effects = EventEffects.new(effects, sim)
	_ambient = AmbientEmitters.new(effects, sim, bank)
	var painters: Array[Callable] = [_paint_terrain, _paint_liquid, _paint_objects, _paint_fog, _paint_overlays]
	for painter in painters:
		var layer := Layer.new()
		layer.painter = painter
		add_child(layer)
		_layers.append(layer)
	_liquid_layer = _layers[1]
	_fog_layer = _layers[3]
	if _liquid_mat != null:
		_liquid_layer.material = _liquid_mat
	_fog_layer.material = _fog.material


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
	time += dt
	minimap.update(dt)
	_event_effects.update(dt)
	_ambient.update(dt, _team, crystal_key)
	effects.update(dt)


## Setzt Kamera und Zeichenoptionen und löst ein Neuzeichnen aus.
## `view_pixels`: Kamerarechteck in Weltpixeln. Optionen: player, selection (Dictionary id→true), hover_id,
## placement ({item, tx, ty, valid, cells?, player?}), show_health_all (die Zeit kommt über `advance`).
func set_view(view_pixels: Rect2, options: Dictionary = {}) -> void:
	_view = _clamp_view(view_pixels)
	_player = int(options.get("player", 0))
	_selection = options.get("selection", {})
	_hover_id = int(options.get("hover_id", 0))
	_placement = options.get("placement", {})
	_show_health_all = bool(options.get("show_health_all", false))
	for layer in _layers:
		layer.queue_redraw()


func _clamp_view(v: Rect2) -> Rect2:
	var map := world.map
	var mw := float(map.w * TILE)
	var mh := float(map.h * TILE)
	var w := minf(v.size.x, mw)
	var h := minf(v.size.y, mh)
	return Rect2(clampf(v.position.x, 0.0, mw - w), clampf(v.position.y, 0.0, mh - h), w, h)


func _team(owner: int) -> String:
	if owner >= 0 and owner < world.players.size():
		return world.players[owner].color
	return "yellow"


func _allied(owner: int, player: int) -> bool:
	if owner == player:
		return true
	if owner < 0 or owner >= world.players.size() or player >= world.players.size():
		return false
	return world.players[owner].team == world.players[player].team


func _wall_mask(b: Building) -> int:
	if _wall_tick != world.tick:
		_wall_keys.clear()
		for o in world.buildings:
			if BuildingDefs.BUILDINGS[o.type].get("wall", false):
				_wall_keys[o.ty * world.map.w + o.tx] = o.owner
		_wall_tick = world.tick
	var m := world.map.w
	return (1 if _wall_at(b.tx, b.ty - 1, b.owner, m) else 0) | (2 if _wall_at(b.tx + 1, b.ty, b.owner, m) else 0) \
		| (4 if _wall_at(b.tx, b.ty + 1, b.owner, m) else 0) | (8 if _wall_at(b.tx - 1, b.ty, b.owner, m) else 0)


func _wall_at(x: int, y: int, owner: int, map_w: int) -> bool:
	return _wall_keys.get(y * map_w + x, -99) == owner


# ------------------------------------------------------------ Schichten

func _paint_terrain(c: CanvasItem) -> void:
	var vx := roundf(_view.position.x)
	var vy := roundf(_view.position.y)
	var src := Rect2(vx, vy, _view.size.x, _view.size.y)
	c.draw_texture_rect_region(_terrain_tex, Rect2(Vector2.ZERO, _view.size), src)
	c.draw_texture_rect_region(_decals.texture, Rect2(Vector2.ZERO, _view.size), src)


func _paint_liquid(c: CanvasItem) -> void:
	if _liquid_mask == null:
		return
	var vx := roundf(_view.position.x)
	var vy := roundf(_view.position.y)
	_liquid_mat.set_shader_parameter("view_origin", Vector2(vx, vy))
	_liquid_mat.set_shader_parameter("frame", int(time * 6.0) % 8)
	c.draw_texture_rect_region(_liquid_mask, Rect2(Vector2.ZERO, _view.size), Rect2(vx, vy, _view.size.x, _view.size.y))


func _paint_fog(c: CanvasItem) -> void:
	if _player >= world.players.size():
		return
	var fog := world.players[_player].fog
	_fog.refresh(fog)
	_fog.set_view_origin(Vector2(roundf(_view.position.x), roundf(_view.position.y)))
	c.draw_rect(Rect2(Vector2.ZERO, _view.size), Color.WHITE)


func _paint_objects(c: CanvasItem) -> void:
	var map := world.map
	var vx := int(roundf(_view.position.x))
	var vy := int(roundf(_view.position.y))
	var vw := _view.size.x
	var vh := _view.size.y
	var fog := world.players[_player].fog if _player < world.players.size() else null
	_draw_crystals(c, vx, vy)

	_items.clear()
	_air.clear()
	for b in world.buildings:
		if float(b.tx * TILE) > vx + vw + 8.0 or float((b.tx + b.w) * TILE) < vx - 8.0 or float(b.ty * TILE) > vy + vh + 70.0 or float((b.ty + b.h) * TILE) < vy - 8.0:
			continue
		if not _allied(b.owner, _player) and fog != null:
			var ex := mini(map.w - 1, b.tx + (b.w >> 1))
			var ey := mini(map.h - 1, b.ty + (b.h >> 1))
			if fog.explored[ey * map.w + ex] == 0:
				continue
		var walkable: bool = BuildingDefs.BUILDINGS[b.type].get("walkable", false)
		_items.append({ "y": float(b.ty * TILE) if walkable else float((b.ty + b.h) * TILE - 1), "e": b, "n": _items.size() })
	for u in world.units:
		var sx := u.x * TILE - vx
		var sy := u.y * TILE - vy
		if sx < -60.0 or sy < -90.0 or sx > vw + 60.0 or sy > vh + 60.0:
			continue
		var tx := clampi(floori(u.x), 0, map.w - 1)
		var ty := clampi(floori(u.y), 0, map.h - 1)
		if not _allied(u.owner, _player) and fog != null and fog.visible[ty * map.w + tx] == 0:
			continue
		if u.z > 0.05 or UnitVisuals.unit_visual(u.type)["flying"]:
			_air.append(u)
		else:
			_items.append({ "y": u.y * TILE, "e": u, "n": _items.size() })
	_items.sort_custom(func(a: Dictionary, b: Dictionary) -> bool:
		return float(a["n"]) < float(b["n"]) if a["y"] == b["y"] else float(a["y"]) < float(b["y"]))
	for it in _items:
		var e: Entity = it["e"]
		if e.is_building:
			_draw_building(c, e as Building, vx, vy)
		else:
			_draw_ground_unit(c, e as Unit, vx, vy)

	_draw_projectiles(c, vx, vy)
	_air.sort_custom(func(a: Unit, b: Unit) -> bool: return a.y < b.y)
	for u in _air:
		_draw_air_shadow(c, u, vx, vy)
	for u in _air:
		_draw_air_unit(c, u, vx, vy)
	effects.draw(c, Rect2(vx, vy, vw, vh), _player)


func _paint_overlays(c: CanvasItem) -> void:
	var vx := int(roundf(_view.position.x))
	var vy := int(roundf(_view.position.y))
	for it in _items:
		var e: Entity = it["e"]
		var sel := _selection.has(e.id)
		var hover := _hover_id == e.id
		if not sel and not hover and not _show_health_all:
			continue
		if e.is_building:
			_draw_building_overlay(c, e as Building, vx, vy, sel)
		else:
			_draw_unit_overlay(c, e as Unit, vx, vy, sel)
	for u in _air:
		if _selection.has(u.id) or _hover_id == u.id or _show_health_all:
			_draw_unit_overlay(c, u, vx, vy, _selection.has(u.id))
	if not _placement.is_empty():
		_draw_placement(c, vx, vy)


# ------------------------------------------------------------ Welt

func _draw_crystals(c: CanvasItem, vx: int, vy: int) -> void:
	var map := world.map
	var tx0 := maxi(0, floori(float(vx) / TILE) - 1)
	var ty0 := maxi(0, floori(float(vy) / TILE) - 1)
	var tx1 := mini(map.w - 1, floori((vx + _view.size.x) / TILE) + 1)
	var ty1 := mini(map.h - 1, floori((vy + _view.size.y) / TILE) + 1)
	var sparkle: Array = GfxPalette.RAMPS["energy"]
	for ty in range(ty0, ty1 + 1):
		for tx in range(tx0, tx1 + 1):
			var amt := map.resource[ty * map.w + tx]
			if amt == 0:
				continue
			var level := 3 if amt > 650 else (2 if amt > 280 else 1)
			var hv := GfxMath.hash2(tx, ty, 31)
			var spr := bank.crystal(crystal_key, level, int(floorf(hv * 4.0)))
			var x := float(tx * TILE - vx)
			var y := float(ty * TILE - vy)
			spr.draw(c, Vector2(x, y))
			var ph := fposmod(time * 0.6 + hv * 7.0, 1.0)
			if ph < 0.08:
				var tips: Array = spr.meta["tips"]
				var tip: Array = tips[int(floorf(hv * 13.0)) % tips.size()]
				var sx := x + float(tip[0]) - spr.ox
				var sy := y + float(tip[1]) - spr.oy
				c.draw_rect(Rect2(sx, sy - 2, 1, 5), Color(String(sparkle[6])))
				c.draw_rect(Rect2(sx - 2, sy, 5, 1), Color(String(sparkle[6])))
				c.draw_rect(Rect2(sx - 1, sy - 1, 3, 3), Color(String(sparkle[5])))
				c.draw_rect(Rect2(sx, sy, 1, 1), Color.WHITE)
	for s in map.springs:
		var x := float(s.x * TILE - vx)
		var y := float(s.y * TILE - vy)
		if x < -30.0 or y < -30.0 or x > _view.size.x + 30.0 or y > _view.size.y + 30.0:
			continue
		bank.spring(crystal_key).draw(c, Vector2(floorf(x), floorf(y)))
		if sin(time * 3.0 + s.x) > 0.6:
			c.draw_rect(Rect2(floorf(x) + 12.0, floorf(y) + 4.0, 1, 1), Color.WHITE)


func _draw_building(c: CanvasItem, b: Building, vx: int, vy: int) -> void:
	var def: Dictionary = BuildingDefs.BUILDINGS[b.type]
	var team := _team(b.owner)
	var x := float(b.tx * TILE - vx)
	var y := float(b.ty * TILE - vy)
	var damaged := b.hp / maxf(b.max_hp, 1.0) < 0.5
	var spr: AtlasFrame
	if def.get("wall", false):
		spr = bank.wall(team, _wall_mask(b), damaged)
	else:
		spr = bank.building(b.type, team, damaged, b.powered, crystal_key)
	if spr == null:
		return
	if b.build_progress < 1.0:
		_draw_construction(c, spr, x, y, b)
		return
	spr.draw(c, Vector2(x, y))
	var anchors: Dictionary = spr.meta.get("anchors", {})
	if anchors.has("head"):
		var a: Dictionary = (anchors["head"] as Array)[0]
		var hx := x + float(a["x"]) - spr.ox
		var hy := y + float(a["y"]) - spr.oy
		var f := GfxMath.facing_index(b.turret_facing, 16)
		bank.head(b.type, team, f).draw(c, Vector2(hx, hy))
		if b.fire_flash > 0.0:
			var l := float(UnitVisuals.structure_visual(b.type)["barrel"])
			EffectsSystem.draw_muzzle(c, roundf(hx + cos(b.turret_facing) * l), roundf(hy + sin(b.turret_facing) * l - 2.0), b.turret_facing, 2)
	if anchors.has("dish"):
		var a2: Dictionary = (anchors["dish"] as Array)[0]
		var f2 := (int(time * 5.0) % 16) if b.powered else 4
		bank.head("radar", team, f2).draw(c, Vector2(x + float(a2["x"]) - spr.ox, y + float(a2["y"]) - spr.oy))
	if b.powered and spr.meta.has("lights"):
		for l: Dictionary in spr.meta["lights"]:
			if sin((time * float(l["rate"]) + float(l["phase"])) * PI * 2.0) <= 0.0:
				continue
			var lx := x + float(l["x"]) - spr.ox
			var ly := y + float(l["y"]) - spr.oy
			var col := Color(String(l["color"]))
			c.draw_rect(Rect2(lx, ly, 1, 1), col)
			var half := Color(col, 0.5)
			c.draw_rect(Rect2(lx - 1, ly, 3, 1), half)
			c.draw_rect(Rect2(lx, ly - 1, 1, 3), half)
	var glow: String = UnitVisuals.structure_visual(b.type)["glow"]
	if glow != "" and b.powered and anchors.has("glow"):
		var g: Dictionary = (anchors["glow"] as Array)[0]
		if sin(time * 4.0) > 0.0:
			c.draw_rect(Rect2(x + float(g["x"]) - spr.ox - 1.0, y + float(g["y"]) - spr.oy - 1.0, 3, 3), Color(glow))
	if b.repairing and int(time * 3.0) % 2 == 0:
		_draw_wrench(c, x + b.w * TILE / 2.0, y - 6.0)


func _draw_construction(c: CanvasItem, spr: AtlasFrame, x: float, y: float, b: Building) -> void:
	var cw := spr.size().x
	var ch := spr.size().y
	var vis := maxi(1, floori(ch * b.build_progress))
	var sx := x - spr.ox
	var sy := y - spr.oy
	var region := spr.texture.region
	c.draw_texture_rect_region(spr.texture.atlas, Rect2(sx, sy + ch - vis, cw, vis), Rect2(region.position.x, region.position.y + ch - vis, cw, vis))
	var line_y := sy + ch - vis
	var scan := Color("#fff2b0")
	var phase := int(time * 30.0)
	for i in range(0, cw, 2):
		if (i + phase) % 6 < 3:
			c.draw_rect(Rect2(sx + i, line_y, 1, 1), scan)
	var fw := float(b.w * TILE)
	var fh := float(b.h * TILE)
	var gold := Color("#f2d24e")
	for i in range(0, int(fw), 4):
		c.draw_rect(Rect2(x + i, y, 2, 1), gold)
		c.draw_rect(Rect2(x + i, y + fh - 1.0, 2, 1), gold)
	for i in range(0, int(fh), 4):
		c.draw_rect(Rect2(x, y + i, 1, 2), gold)
		c.draw_rect(Rect2(x + fw - 1.0, y + i, 1, 2), gold)
	if int(time * 12.0) % 3 == 0:
		c.draw_rect(Rect2(sx + floorf(GfxMath.hash2(b.id, int(time * 12.0), 1) * cw), line_y - 1.0, 2, 2), Color.WHITE)


func _draw_wrench(c: CanvasItem, cx: float, cy: float) -> void:
	var k := Color("#0a0b10")
	c.draw_rect(Rect2(cx - 4, cy - 4, 9, 9), k)
	c.draw_rect(Rect2(cx - 3, cy - 3, 7, 7), Color("#6ee26a"))
	c.draw_rect(Rect2(cx - 1, cy - 2, 3, 5), k)
	c.draw_rect(Rect2(cx - 2, cy - 1, 5, 3), k)
	c.draw_rect(Rect2(cx, cy - 2, 1, 5), Color("#d0ffc8"))
	c.draw_rect(Rect2(cx - 2, cy, 5, 1), Color("#d0ffc8"))


func _draw_ground_unit(c: CanvasItem, u: Unit, vx: int, vy: int) -> void:
	var vis := UnitVisuals.unit_visual(u.type)
	var team := _team(u.owner)
	var x := roundf(u.x * TILE - vx)
	var y := roundf(u.y * TILE - vy)
	var drawer: String = vis["drawer"]
	if drawer == "beast":
		_draw_beast(c, u, x, y)
		return
	if drawer == "infantry":
		_draw_infantry(c, u, team, x, y)
		return
	var f := GfxMath.facing_index(u.facing, 16)
	var frame := (int(u.anim_time * 9.0) % 3) if u.moving else 0
	var variant := mini(3, ceili(u.cargo_fill * 3.0)) if vis["cargoGauge"] else 0
	bank.vehicle(u.type, team, f, frame, variant, crystal_key).draw(c, Vector2(x, y))
	if bank.has_turret(u.type):
		var lift := bank.turret_lift(u.type)
		var tf := GfxMath.facing_index(u.turret_facing, 16)
		bank.turret(u.type, team, tf).draw(c, Vector2(x, y - lift))
		if u.fire_flash > 0.0:
			var l := float(vis["barrel"])
			EffectsSystem.draw_muzzle(c, roundf(x + cos(u.turret_facing) * l), roundf(y + sin(u.turret_facing) * l - lift - 1.0), u.turret_facing, 2)
	elif u.fire_flash > 0.0 and u.armed:
		var l2 := float(vis["barrel"])
		EffectsSystem.draw_muzzle(c, roundf(x + cos(u.facing) * l2), roundf(y + sin(u.facing) * l2 - 3.0), u.facing, 1)


const SQUAD_OFFSETS := {
	1: [[0, 1]],
	2: [[-4, -1], [4, 2]],
	3: [[-5, -3], [5, -2], [0, 4]],
}


func _draw_infantry(c: CanvasItem, u: Unit, team: String, x: float, y: float) -> void:
	var count := clampi(u.squad, 1, 3)
	var offs: Array = SQUAD_OFFSETS[count]
	var dir := GfxMath.facing_index(u.facing, 8)
	var firing := u.fire_flash > 0.0
	for i in offs.size():
		var o: Array = offs[i]
		var frame := 4 if firing else ((int(u.anim_time * 8.0) + i) % 4 if u.moving else 5)
		bank.infantry(u.type, team, dir, frame).draw(c, Vector2(x + float(o[0]), y + float(o[1]) + 2.0))


func _draw_beast(c: CanvasItem, u: Unit, x: float, y: float) -> void:
	if u.submerged:
		bank.beast_mound(int(time * 8.0) % 4).draw(c, Vector2(x, y))
		return
	var cs := cos(u.facing)
	var sn := sin(u.facing)
	for seg in [[-20, 6], [-14, 7], [-8, 9]]:
		var d: float = seg[0]
		bank.beast_segment(int(seg[1])).draw(c, Vector2(roundf(x + cs * d), roundf(y + sn * d)))
	var open := 3 if u.state == "eat" else int(time * 3.0) % 3
	bank.beast_head(open).draw(c, Vector2(x, y))


func _draw_air_shadow(c: CanvasItem, u: Unit, vx: int, vy: int) -> void:
	var f := GfxMath.facing_index(u.facing, 16)
	var x := roundf(u.x * TILE - vx + u.z * 8.0)
	var y := roundf(u.y * TILE - vy + u.z * 8.0)
	var spr := bank.air_shadow(u.type, f)
	if spr != null:
		spr.draw(c, Vector2(x, y))


func _draw_air_unit(c: CanvasItem, u: Unit, vx: int, vy: int) -> void:
	var team := _team(u.owner)
	var f := GfxMath.facing_index(u.facing, 16)
	var x := roundf(u.x * TILE - vx)
	var y := roundf(u.y * TILE - vy - GfxMath.altitude_px(u.z))
	bank.vehicle(u.type, team, f, int(time * 12.0) % 2, 0, crystal_key).draw(c, Vector2(x, y))
	if u.fire_flash > 0.0:
		var l := float(UnitVisuals.unit_visual(u.type)["barrel"])
		EffectsSystem.draw_muzzle(c, roundf(x + cos(u.facing) * l), roundf(y + sin(u.facing) * l), u.facing, 1)


func _draw_projectiles(c: CanvasItem, vx: int, vy: int) -> void:
	for p in world.projectiles:
		var x := roundf(p.x * TILE - vx)
		var y := roundf(p.y * TILE - vy)
		if x < -20.0 or y < -40.0 or x > _view.size.x + 20.0 or y > _view.size.y + 20.0:
			continue
		var lift := roundf(GfxMath.altitude_px(p.z))
		if lift > 2.0:
			c.draw_rect(Rect2(x - 1, y, 3, 1), Color(0, 0, 0, 0.35))
		bank.projectile(p.type, GfxMath.facing_index(p.angle, 16)).draw(c, Vector2(x, y - lift))


# ------------------------------------------------------------ Overlays

func _draw_unit_overlay(c: CanvasItem, u: Unit, vx: int, vy: int, selected: bool) -> void:
	var vis := UnitVisuals.unit_visual(u.type)
	var box: Dictionary = vis["box"]
	var lift := GfxMath.altitude_px(u.z)
	var cx := roundf(u.x * TILE - vx)
	var cy := roundf(u.y * TILE - vy - lift)
	var bw := int(box["w"])
	var bh := int(box["h"])
	var x0 := cx - float(bw >> 1)
	var y0 := cy - float(int(box["top"])) + 2.0
	if selected:
		draw_brackets(c, x0, y0, bw, bh, Color("#f2f4f0"))
	draw_health_bar(c, cx - float(bw >> 1), y0 - 4.0, bw, u.hp / maxf(u.max_hp, 1.0))
	if u.rank > 0:
		for i in u.rank:
			c.draw_rect(Rect2(x0 + bw - 2 - i * 3, y0 + bh - 2, 2, 2), Color("#f2dc4a"))
	if vis["cargoGauge"] and selected:
		c.draw_rect(Rect2(cx - float(bw >> 1), y0 + bh + 1, bw, 3), Color("#0a0b10"))
		c.draw_rect(Rect2(cx - float(bw >> 1) + 1.0, y0 + bh + 2, roundf((bw - 2) * u.cargo_fill), 1), Color("#5fd6ea"))


func _draw_building_overlay(c: CanvasItem, b: Building, vx: int, vy: int, selected: bool) -> void:
	var x := float(b.tx * TILE - vx)
	var y := float(b.ty * TILE - vy)
	var w := b.w * TILE
	var h := b.h * TILE
	var def: Dictionary = BuildingDefs.BUILDINGS[b.type]
	var spr: AtlasFrame = null if def.get("wall", false) else bank.building(b.type, _team(b.owner), false, true, crystal_key)
	var top := y - spr.oy + 4.0 if spr != null else y - 8.0
	if selected:
		draw_brackets(c, x, top, w, y + h - top, Color("#f2f4f0"))
	draw_health_bar(c, x + 2.0, top - 5.0, w - 4, b.hp / maxf(b.max_hp, 1.0))


func _draw_placement(c: CanvasItem, vx: int, vy: int) -> void:
	var item: String = _placement["item"]
	var def: Dictionary = BuildingDefs.BUILDINGS.get(item, {})
	if def.is_empty():
		return
	var size: Array = def["size"]
	var w := int(size[0])
	var h := int(size[1])
	var x := float(int(_placement["tx"]) * TILE - vx)
	var y := float(int(_placement["ty"]) * TILE - vy)
	var team := _team(int(_placement.get("player", 0)))
	var spr: AtlasFrame = bank.wall(team, 0) if def.get("wall", false) else bank.building(item, team, false, true, crystal_key)
	if spr != null:
		spr.draw(c, Vector2(x, y), Color(1, 1, 1, 0.55))
	var cells: Variant = _placement.get("cells")
	for j in h:
		for i in w:
			var ok: bool = cells[j * w + i] if cells != null else bool(_placement["valid"])
			var cx := x + i * TILE
			var cy := y + j * TILE
			c.draw_rect(Rect2(cx + 1, cy + 1, TILE - 2, TILE - 2), Color(80.0 / 255, 240.0 / 255, 90.0 / 255, 0.28) if ok else Color(240.0 / 255, 60.0 / 255, 40.0 / 255, 0.38))
			var blink := int(time * 4.0) % 2 == 0 or ok
			if not blink:
				continue
			var col := Color("#6ee26a") if ok else Color("#ec4a38")
			for r in [Rect2(cx, cy, 4, 1), Rect2(cx, cy, 1, 4), Rect2(cx + TILE - 4, cy, 4, 1), Rect2(cx + TILE - 1, cy, 1, 4),
					Rect2(cx, cy + TILE - 1, 4, 1), Rect2(cx, cy + TILE - 4, 1, 4), Rect2(cx + TILE - 4, cy + TILE - 1, 4, 1), Rect2(cx + TILE - 1, cy + TILE - 4, 1, 4)]:
				c.draw_rect(r, col)


## Auswahlklammern (zwei Pixel Schatten).
static func draw_brackets(c: CanvasItem, x: float, y: float, w: float, h: float, color: Color) -> void:
	var l := minf(5.0, floorf(minf(w, h) / 3.0))
	var shadow := Color("#0a0b10")
	var seg := func(sx: float, sy: float, dx: float, dy: float) -> void:
		var rw := dx if dx != 0.0 else 1.0
		var rh := dy if dy != 0.0 else 1.0
		c.draw_rect(Rect2(sx + 1, sy + 1, rw, rh), shadow)
		c.draw_rect(Rect2(sx, sy, rw, rh), color)
	seg.call(x, y, l, 0.0)
	seg.call(x, y, 0.0, l)
	seg.call(x + w - l, y, l, 0.0)
	seg.call(x + w - 1.0, y, 0.0, l)
	seg.call(x, y + h - 1.0, l, 0.0)
	seg.call(x, y + h - l, 0.0, l)
	seg.call(x + w - l, y + h - 1.0, l, 0.0)
	seg.call(x + w - 1.0, y + h - l, 0.0, l)


## Lebensbalken (grün > 60 %, gelb > 30 %, sonst rot).
static func draw_health_bar(c: CanvasItem, x: float, y: float, w: float, ratio: float) -> void:
	var r := clampf(ratio, 0.0, 1.0)
	c.draw_rect(Rect2(x - 1, y - 1, w + 2, 4), Color("#0a0b10"))
	c.draw_rect(Rect2(x, y, w, 2), Color("#2a1414"))
	var col := Color(GfxPalette.UI["green"]) if r > 0.6 else (Color(GfxPalette.UI["yellow"]) if r > 0.3 else Color(GfxPalette.UI["red"]))
	var fill := maxf(1.0, roundf(w * r))
	c.draw_rect(Rect2(x, y, fill, 2), col)
	c.draw_rect(Rect2(x, y, fill, 1), Color(1, 1, 1, 0.35))
	var i := 3
	while i < w:
		c.draw_rect(Rect2(x + i, y, 1, 2), Color("#0a0b10"))
		i += 4
