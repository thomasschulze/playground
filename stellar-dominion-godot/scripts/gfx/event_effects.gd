class_name EventEffects
extends RefCounted
## Sim-Ereignis → kosmetischer Effekt (Port von gfx/effects/EventEffects.js). Liest nur die Ereignis-Dictionaries
## (CONTRACT §3) und das Read-Model; unbekannte Ereignistypen werden ignoriert.

const TILE := Const.TILE

var _fx: EffectsSystem
var _world: SimulationApi
var _time := 0.0
var _pending: Array[Dictionary] = []


func _init(effects: EffectsSystem, world: SimulationApi) -> void:
	_fx = effects
	_world = world


func handle(ev: Dictionary) -> void:
	match StringName(ev["type"]):
		Protocol.Event.WEAPON_FIRED: _weapon_fired(ev)
		Protocol.Event.WEAPON_IMPACTED: _weapon_impacted(ev)
		Protocol.Event.EXPLODED:
			_fx.explosion(_px(ev["x"]), _px(ev["y"]), clampi(int(ev["size"]), 1, 4))
		Protocol.Event.UNIT_DIED: _unit_died(ev)
		Protocol.Event.BUILDING_DESTROYED: _building_destroyed(ev)
		Protocol.Event.BUILDING_PLACED: _building_placed(ev)
		Protocol.Event.HARVEST_UNLOADED:
			_fx.text(_px(ev["x"]), _px(ev["y"]) - 10.0, "+%d" % GfxMath.js_round(float(ev["amount"])), Color(GfxPalette.UI["green"]), int(ev["owner"]))
		Protocol.Event.DEPLOYED: _deployed(ev)
		Protocol.Event.SOLD:
			_fx.sparks(_px(float(ev["tx"]) + float(ev.get("w", 1)) / 2.0), _px(float(ev["ty"]) + float(ev.get("h", 1)) / 2.0), 10, "#f2dc4a")
		Protocol.Event.CAPTURED: _captured(ev)
		Protocol.Event.BEAST_SURFACED:
			_dust_cloud(ev, 12, 1, 30.0, 20.0, 5)
		Protocol.Event.BEAST_ATE:
			_fx.debris(_px(ev["x"]), _px(ev["y"]), 10)
			_dust_cloud(ev, 14, 2, 34.0, 24.0, 6)
		Protocol.Event.DROPSHIP_LANDED:
			_fx.ring(_px(ev["x"]), _px(ev["y"]), 40.0, Color("#d8c8a0"))
			_dust_cloud(ev, 16, 3, 70.0, 50.0, 6)


## Rückt die Uhr vor und löst fällige verzögerte Effekte aus.
func update(dt: float) -> void:
	_time += dt
	if _pending.is_empty():
		return
	var due: Array[Dictionary] = []
	var rest: Array[Dictionary] = []
	for p in _pending:
		if float(p["at"]) <= _time:
			due.append(p)
		else:
			rest.append(p)
	_pending = rest
	for p in due:
		(p["fn"] as Callable).call()


func _later(delay: float, fn: Callable) -> void:
	_pending.append({ "at": _time + delay, "fn": fn })


static func _px(v: Variant) -> float:
	return float(v) * float(TILE)


func _weapon_fired(ev: Dictionary) -> void:
	var x := _px(ev["x"])
	var y := _px(ev["y"])
	var angle := atan2(float(ev["targetY"]) - float(ev["y"]), float(ev["targetX"]) - float(ev["x"]))
	var weapon: Variant = WeaponDefs.WEAPONS.get(ev["weapon"])
	if weapon == null:
		return
	var w: Dictionary = weapon
	if w["projectile"] == "bullet":
		var tick := _world.tick
		var src := int(ev["sourceId"])
		_fx.tracer(x + cos(angle) * 5.0, y + sin(angle) * 5.0 - 3.0,
			_px(ev["targetX"]) + (GfxMath.hash2(src, tick, 1) - 0.5) * 6.0,
			_px(ev["targetY"]) + (GfxMath.hash2(tick, src, 2) - 0.5) * 6.0 - 2.0,
			String(w.get("tracer", "#ffe070")))
	elif w["projectile"] == "missile":
		_fx.smoke(x, y, 3.0, 1.0)


func _weapon_impacted(ev: Dictionary) -> void:
	var x := _px(ev["x"])
	var y := _px(ev["y"])
	var splash := float(ev.get("splash", 0.0))
	match String(ev["warhead"]):
		"bullet": _fx.sparks(x, y, 2)
		"plasma": _fx.plasma_burst(x, y)
		"he": _fx.explosion(x, y, 3 if splash > 0.8 else 2)
		"rocket":
			_fx.explosion(x, y, 2 if splash > 0.6 else 1)
			_fx.smoke(x, y, 3.0, 1.2)
		_:
			_fx.explosion(x, y, 1)
			_fx.scorch(x, y, 3.0)


func _unit_died(ev: Dictionary) -> void:
	var def: Dictionary = UnitDefs.UNITS.get(ev["entityType"], {})
	var x := _px(ev["x"])
	var y := _px(ev["y"])
	var move: String = def.get("move", "")
	if move == "foot":
		_fx.sparks(x, y, 4, "#b02020")
		_fx.dust(x, y)
		_fx.scorch(x, y, 3.0)
	elif move == "beast":
		_fx.explosion(x, y, 3)
	else:
		_fx.explosion(x, y, 3 if def.get("armor", "") == "heavy" else 2)


func _building_destroyed(ev: Dictionary) -> void:
	var bw := int(ev.get("w", 1))
	var bh := int(ev.get("h", 1))
	var x := _px(ev["tx"])
	var y := _px(ev["ty"])
	var w := float(bw * TILE)
	var h := float(bh * TILE)
	var n := maxi(1, bw * bh)
	var id := int(ev["id"])
	for i in n + 1:
		var ex := x + GfxMath.hash2(i, id, 4) * w
		var ey := y + GfxMath.hash2(id, i, 5) * h
		_later(float(i) * 0.12, func() -> void: _fx.explosion(ex, ey, 3 if n >= 6 else 2))
	_later(0.1 + float(n) * 0.08, func() -> void: _fx.explosion(x + w / 2.0, y + h / 2.0, 4 if n >= 6 else 3))
	for i in n * 2:
		_fx.smoke(x + GfxMath.hash2(i, 3, id) * w, y + GfxMath.hash2(i, 4, id) * h, 5.0, 3.0)
	_fx.rubble(x, y, w, h)


func _building_placed(ev: Dictionary) -> void:
	var w := int(ev.get("w", 1))
	var h := int(ev.get("h", 1))
	for i in w * h * 2:
		_fx.dust(_px(ev["tx"]) + GfxMath.hash2(i, 1, 2) * w * TILE, _px(ev["ty"]) + h * TILE - 2.0, "dust", 3)


func _deployed(ev: Dictionary) -> void:
	_fx.ring(_px(ev["x"]), _px(ev["y"]), 30.0, Color("#f2dc4a"))
	for i in 10:
		_fx.dust(_px(ev["x"]) + (GfxMath.hash2(i, 9, 9) - 0.5) * 50.0, _px(ev["y"]) + (GfxMath.hash2(9, i, 9) - 0.5) * 40.0, "dust", 4)


func _captured(ev: Dictionary) -> void:
	var b := _world.get_entity(int(ev["id"]))
	if b != null and b.is_building:
		var bb := b as Building
		_fx.ring((bb.tx + bb.w / 2.0) * TILE, (bb.ty + bb.h / 2.0) * TILE, 26.0, Color("#5fd6ea"))


func _dust_cloud(ev: Dictionary, count: int, salt: int, spread_x: float, spread_y: float, radius: int) -> void:
	for i in count:
		_fx.dust(_px(ev["x"]) + (GfxMath.hash2(i, salt, 5) - 0.5) * spread_x, _px(ev["y"]) + (GfxMath.hash2(salt, i, 5) - 0.5) * spread_y, "dust", radius)
