class_name ProjectileSystem
extends RefCounted
## Bewegt Geschosse und löst Treffer auf (Direkttreffer + Splash).

var world: SimWorld


func _init(w: SimWorld) -> void:
	world = w


func update(dt: float) -> void:
	for p in world.projectiles:
		if p.dead:
			continue
		p.age += dt
		if p.target_id != 0:
			var t := world.get_entity(p.target_id)
			if t != null and not t.dead and t.targetable():
				p.tx = t.x
				p.ty = t.y
			else:
				p.target_id = 0
		var dx := p.tx - p.x
		var dy := p.ty - p.y
		var d := sqrt(dx * dx + dy * dy)
		var step := float(p.weapon["speed"]) * dt
		var target_z := 1.0 if p.target_air else 0.05
		if d <= step or p.age > 6.0:
			p.x = p.tx
			p.y = p.ty
			p.z = target_z
			_impact(p)
			continue
		p.x += (dx / d) * step
		p.y += (dy / d) * step
		p.angle = atan2(dy, dx)
		var ddx := p.x - p.sx
		var ddy := p.y - p.sy
		var travelled := sqrt(ddx * ddx + ddy * ddy)
		var progress := minf(1.0, travelled / maxf(0.01, travelled + d))
		if p.type == "missile":
			p.z = p.z0 + (target_z - p.z0) * progress + sin(progress * PI) * maxf(1.0, p.total_dist * 0.3)
		else:
			p.z = p.z0 + (target_z - p.z0) * progress
	var alive: Array[Projectile] = []
	for p in world.projectiles:
		if not p.dead:
			alive.append(p)
	world.projectiles = alive


func _impact(p: Projectile) -> void:
	p.dead = true
	var weapon := p.weapon
	world.emit(Protocol.Event.WEAPON_IMPACTED, { "weapon": p.weapon_key, "warhead": weapon["warhead"], "x": p.x, "y": p.y, "splash": weapon["splash"] })
	var source := world.get_entity(p.source_id)
	var damage := float(weapon["damage"]) * p.damage_mul
	var direct := world.get_entity(p.direct_target_id)
	var direct_hit: Entity = null
	if direct != null and not direct.dead and direct.targetable():
		var d: float
		if direct.is_building:
			var db := direct as Building
			d = Geometry.distance_to_rect(p.x, p.y, db.tx, db.ty, db.w, db.h)
		else:
			d = Geometry.distance(direct.x, direct.y, p.x, p.y)
		if d <= 0.6:
			direct_hit = direct
			Damage.apply_damage(world, direct, damage, weapon["warhead"], source, p.owner)
	var r := float(weapon["splash"])
	if r <= 0.0:
		return
	for u in world.units:
		if u == direct_hit or not u.targetable() or u.is_air != p.target_air:
			continue
		if not world.are_enemies(p.owner, u.owner):
			continue
		var d2 := Geometry.distance(u.x, u.y, p.x, p.y)
		if d2 > r:
			continue
		Damage.apply_damage(world, u, damage * (1.0 - 0.6 * (d2 / r)) * (0.5 if direct_hit != null else 1.0), weapon["warhead"], source, p.owner)
	if p.target_air:
		return
	for b in world.buildings:
		if b == direct_hit or b.dead or not world.are_enemies(p.owner, b.owner):
			continue
		var d3 := Geometry.distance_to_rect(p.x, p.y, b.tx, b.ty, b.w, b.h)
		if d3 > r:
			continue
		Damage.apply_damage(world, b, damage * (1.0 - 0.6 * (d3 / r)) * (0.5 if direct_hit != null else 1.0), weapon["warhead"], source, p.owner)
