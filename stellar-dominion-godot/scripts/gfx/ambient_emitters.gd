class_name AmbientEmitters
extends RefCounted
## Zustandsgesteuerte Dauerpartikel (Port von gfx/effects/AmbientEmitters.js): Fahrzeugstaub, Ernte-Funkeln, Wurmspur,
## Landungsschiff-Triebwerke, Schadensrauch, Schornsteinrauch, Reparaturfunken, Raketenspuren.

const RATE := 20.0

var _fx: EffectsSystem
var _world: SimulationApi
var _bank: SpriteBank
var _time := 0.0
var _acc := 0.0


func _init(effects: EffectsSystem, world: SimulationApi, bank: SpriteBank) -> void:
	_fx = effects
	_world = world
	_bank = bank


func update(dt: float, team_of: Callable, crystal_key: String) -> void:
	_time += dt
	_acc += dt
	if _acc < 1.0 / RATE:
		return
	_acc = 0.0
	var step := int(floorf(_time * RATE))
	for u in _world.units:
		_unit(u, step)
	for b in _world.buildings:
		_building(b, step, String(team_of.call(b.owner)), crystal_key)
	for p in _world.projectiles:
		if p.type == "rocket" or p.type == "missile":
			_fx.smoke(p.x * Const.TILE, p.y * Const.TILE - GfxMath.altitude_px(p.z), 2.0, 0.8, "smoke", 2.0)


static func _rnd(a: int, b: int, step: int) -> float:
	return GfxMath.hash2(a, b + step, 77)


func _unit(u: Unit, step: int) -> void:
	var vis := UnitVisuals.unit_visual(u.type)
	var x := u.x * Const.TILE
	var y := u.y * Const.TILE
	if vis["miningDust"] and u.harvesting and _rnd(u.id, 1, step) < 0.5:
		var mx := x + cos(u.facing) * 10.0
		var my := y + sin(u.facing) * 10.0
		_fx.dust(mx, my, "dust", 2)
		if _rnd(u.id, 2, step) < 0.4:
			_fx.sparks(mx, my, 1, "#a2f2f8")
	elif vis["trailDust"] and u.moving and _rnd(u.id, 3, step) < 0.25:
		_fx.dust(x - cos(u.facing) * 9.0, y - sin(u.facing) * 9.0, "dust", 2)
	if vis["burrowDust"] and u.submerged and u.moving and _rnd(u.id, 4, step) < 0.5:
		_fx.dust(x, y, "dust", 3)
	if vis["thrusters"] and u.z > 0.05:
		for lat: int in [-12, -6, 6, 12]:
			if _rnd(u.id, lat + 20, step) >= 0.7:
				continue
			var ex: float = x + cos(u.facing) * -15.0 - sin(u.facing) * float(lat)
			var ey: float = y + sin(u.facing) * -15.0 + cos(u.facing) * float(lat) - GfxMath.altitude_px(u.z)
			_fx.fire(ex, ey + 2.0)
		if u.z < 2.5 and _rnd(u.id, 5, step) < 0.8:
			_fx.dust(x + (_rnd(u.id, 6, step) - 0.5) * 50.0, y + (_rnd(u.id, 7, step) - 0.5) * 30.0, "dust", 5)
	if vis["damageSmoke"] and u.hp < u.max_hp * 0.35 and _rnd(u.id, 8, step) < 0.3:
		_fx.smoke(x, y - 4.0 - GfxMath.altitude_px(u.z), 2.0, 1.0)


func _building(b: Building, step: int, team: String, crystal_key: String) -> void:
	var def: Dictionary = BuildingDefs.BUILDINGS.get(b.type, {})
	if def.is_empty() or def.get("wall", false) or b.build_progress < 1.0:
		return
	var x := float(b.tx * Const.TILE)
	var y := float(b.ty * Const.TILE)
	var ratio := b.hp / maxf(b.max_hp, 1.0)
	if ratio < 0.5 and _rnd(b.id, 1, step) < (0.9 if ratio < 0.25 else 0.45):
		var sx := x + _rnd(b.id, 2, step) * b.w * Const.TILE
		var sy := y + _rnd(b.id, 3, step) * b.h * Const.TILE - 6.0
		_fx.smoke(sx, sy, 3.0, 2.0)
		if ratio < 0.3:
			_fx.fire(sx, sy)
	var spr := _bank.building(b.type, team, false, true, crystal_key)
	var anchors: Dictionary = spr.meta.get("anchors", {}) if spr != null else {}
	var look := UnitVisuals.structure_visual(b.type)
	if anchors.has("smoke") and look["chimney"] != "" and b.powered and (not look["smokeOnlyWhileProducing"] or b.producing) and _rnd(b.id, 4, step) < 0.35:
		for a: Dictionary in anchors["smoke"]:
			_fx.smoke(x + float(a["x"]) - spr.ox, y + float(a["y"]) - spr.oy + 4.0, 2.0, 1.8, String(look["chimney"]), 14.0)
	if b.repairing and _rnd(b.id, 5, step) < 0.4:
		_fx.sparks(x + _rnd(b.id, 6, step) * b.w * Const.TILE, y + _rnd(b.id, 7, step) * b.h * Const.TILE - 8.0, 2, "#6ee26a")
