class_name CombatSystem
extends RefCounted
## Zielen und Feuern für jede bewaffnete Einheit und jedes Gebäude. Die Zielwahl der Einheiten
## übernimmt das OrderSystem; Gebäude wählen ihre Ziele hier selbst.

const TURRET_TURN_RATE := 6.0
const BODY_TURN_RATE := 5.0
const BURST_GAP := 0.12
const AIM_TOLERANCE := 0.18

var world: SimWorld


func _init(w: SimWorld) -> void:
	world = w


func update(dt: float) -> void:
	for b in world.buildings:
		if b.dead or not b.armed or not b.complete():
			continue
		_update_structure(b, dt)
	for u in world.units:
		if u.dead or not u.armed:
			continue
		u.fire_flash = maxf(0.0, u.fire_flash - dt)
		u.cooldown -= dt
		_update_shooter(u, world.get_entity(u.target_id), dt)


func _update_structure(b: Building, dt: float) -> void:
	b.fire_flash = maxf(0.0, b.fire_flash - dt)
	b.cooldown -= dt if b.powered else dt * 0.4
	var t := world.get_entity(b.target_id)
	if t == null or not Targeting.can_target(b.weapon, t) or not Targeting.in_weapon_range(b, t, b.weapon):
		t = null
		b.target_id = 0
		b.scan_timer -= dt
		if b.scan_timer <= 0.0:
			b.scan_timer = 0.4 + world.rng.next() * 0.2
			var found := Targeting.find_target(world, b, float(b.weapon["range"]))
			if found != null and Targeting.in_weapon_range(b, found, b.weapon):
				t = found
				b.target_id = found.id
	_update_shooter(b, t, dt)


## Dreht zum Ziel und feuert, wenn ausgerichtet, in Reichweite und geladen.
func _update_shooter(e: Entity, t: Entity, dt: float) -> void:
	var weapon := e.weapon
	if t == null or not Targeting.can_target(weapon, t):
		e.burst_left = 0
		if not e.is_building and (e as Unit).has_turret:
			var u0 := e as Unit
			u0.turret_facing = Geometry.rotate_toward(u0.turret_facing, u0.facing, TURRET_TURN_RATE * 0.5 * dt)
		return
	var ang := atan2(t.y - e.y, t.x - e.x)
	var aligned: bool
	var has_turret := e.is_building or (e as Unit).has_turret
	if has_turret:
		e.turret_facing = Geometry.rotate_toward(e.turret_facing, ang, TURRET_TURN_RATE * dt)
		aligned = absf(Geometry.angle_diff(e.turret_facing, ang)) < AIM_TOLERANCE
	else:
		var u := e as Unit
		if u.is_air or u.is_infantry:
			if u.is_infantry and u.moving:
				aligned = false
			else:
				u.facing = Geometry.rotate_toward(u.facing, ang, BODY_TURN_RATE * dt) if u.is_air else ang
				aligned = u.is_infantry or absf(Geometry.angle_diff(u.facing, ang)) < 0.35
		elif Navigation.is_nav_idle(u):
			u.facing = Geometry.rotate_toward(u.facing, ang, BODY_TURN_RATE * dt)
			aligned = absf(Geometry.angle_diff(u.facing, ang)) < AIM_TOLERANCE
		else:
			aligned = false
	var in_range := Targeting.in_weapon_range(e, t, weapon)
	if e.burst_left > 0:
		e.burst_timer -= dt
		if e.burst_timer <= 0.0:
			if in_range:
				_fire(e, t, ang)
			e.burst_left -= 1
			e.burst_timer = BURST_GAP
		return
	if e.cooldown <= 0.0 and aligned and in_range:
		_fire(e, t, ang)
		e.burst_left = int(weapon["burst"]) - 1
		e.burst_timer = BURST_GAP
		e.cooldown = float(weapon["cooldown"])


func _fire(e: Entity, t: Entity, ang: float) -> void:
	var weapon := e.weapon
	var weapon_key: String = e.def["weapon"]
	var dmg_mul := 1.0 + 0.2 * float(e.rank)
	e.fire_flash = 0.12
	var muzzle := 0.45 if e.is_building else 0.4
	var sx := e.x + cos(ang) * muzzle
	var sy := e.y + sin(ang) * muzzle
	world.emit(Protocol.Event.WEAPON_FIRED, { "sourceId": e.id, "weapon": weapon_key, "x": sx, "y": sy, "targetX": t.x, "targetY": t.y, "owner": e.owner })
	if weapon["projectile"] == "bullet":
		Damage.apply_damage(world, t, float(weapon["damage"]) * dmg_mul, weapon["warhead"], e, e.owner)
		var jx := t.x + world.rng.range_f(-0.25, 0.25)
		var jy := t.y + world.rng.range_f(-0.25, 0.25)
		world.emit(Protocol.Event.WEAPON_IMPACTED, { "weapon": weapon_key, "warhead": weapon["warhead"], "x": jx, "y": jy, "splash": 0 })
		return
	var tx := t.x
	var ty := t.y
	if t.is_building:
		# auf den nächsten Teil des Fußabdrucks zielen, leicht innen
		var tb := t as Building
		var cx := maxf(tb.tx + 0.3, minf(tb.tx + tb.w - 0.3, sx))
		var cy := maxf(tb.ty + 0.3, minf(tb.ty + tb.h - 0.3, sy))
		tx = (cx + t.x) / 2.0
		ty = (cy + t.y) / 2.0
	var inaccuracy := float(weapon["inaccuracy"])
	if inaccuracy > 0.0:
		var a := world.rng.range_f(0.0, PI * 2.0)
		var r := world.rng.range_f(0.0, inaccuracy)
		tx += cos(a) * r
		ty += sin(a) * r
	var homing := t.id if weapon["projectile"] == "rocket" else 0
	var pz := (e as Unit).z if (not e.is_building and (e as Unit).is_air) else 0.25
	var p := Projectile.new(world.next_id, weapon_key, weapon, e.owner, e.id, sx, sy, pz, tx, ty, homing, dmg_mul)
	world.next_id += 1
	p.direct_target_id = t.id
	p.target_air = not t.is_building and (t as Unit).is_air
	world.projectiles.append(p)
