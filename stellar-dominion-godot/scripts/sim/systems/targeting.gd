class_name Targeting
extends RefCounted
## Zielwahl und Waffenreichweite.


## Kann die Waffe die Entity überhaupt bekämpfen (Luft/Boden, Panzerungsimmunität)?
static func can_target(weapon: Dictionary, target: Entity) -> bool:
	if weapon.is_empty() or target == null or not target.targetable():
		return false
	var is_air := not target.is_building and (target as Unit).is_air
	var allowed: bool = weapon["air"] if is_air else weapon["ground"]
	if not allowed:
		return false
	return float((WeaponDefs.WARHEAD_VS_ARMOR[weapon["warhead"]] as Dictionary).get(target.armor, 0.0)) > 0.0


## Abstand Mittelpunkt zu Mittelpunkt (Mindestreichweite).
static func centre_distance(a: Entity, b: Entity) -> float:
	var dx := b.x - a.x
	var dy := b.y - a.y
	return sqrt(dx * dx + dy * dy)


## Liegt `target` in der Waffenreichweite von `shooter`?
static func in_weapon_range(shooter: Entity, target: Entity, weapon: Dictionary) -> bool:
	var edge: float
	if shooter.is_building:
		edge = _building_edge_distance(shooter as Building, target)
	else:
		edge = Navigation.distance_to(shooter, target)
	if edge > float(weapon["range"]):
		return false
	var min_range := float(weapon["minRange"])
	return min_range <= 0.0 or centre_distance(shooter, target) >= min_range


static func _building_edge_distance(building: Building, target: Entity) -> float:
	# Türme: vom Gebäudemittelpunkt gemessen (Größen 1x1 / 3x3)
	if target.is_building:
		var tb := target as Building
		return maxf(0.0, centre_distance(building, target) - float(tb.w + tb.h) / 4.0)
	return maxf(0.0, centre_distance(building, target) - float(building.w - 1) / 2.0)


## Bestes feindliches Ziel im Radius: bevorzugt bewaffnete Einheiten, dann Gebäude, Mauern zuletzt.
static func find_target(world: SimWorld, shooter: Entity, radius: float) -> Entity:
	var weapon := shooter.weapon
	if weapon.is_empty():
		return null
	var best: Entity = null
	var best_score := INF
	var min_range := float(weapon["minRange"])
	var sx := shooter.x
	var sy := shooter.y
	for o in world.units:
		if not o.targetable() or not world.are_enemies(shooter.owner, o.owner):
			continue
		if not can_target(weapon, o):
			continue
		var dx := o.x - sx
		var dy := o.y - sy
		var d := sqrt(dx * dx + dy * dy)
		if d > radius:
			continue
		if min_range > 0.0 and d < min_range:
			continue
		var score := d - (1.2 if o.armed else 0.0) + (2.0 if o.is_beast else 0.0)
		if score < best_score:
			best_score = score
			best = o
	for b in world.buildings:
		if b.dead or not world.are_enemies(shooter.owner, b.owner):
			continue
		if not can_target(weapon, b):
			continue
		var d2: float
		if shooter.is_building:
			d2 = centre_distance(shooter, b) - float(b.w + b.h) / 4.0
		else:
			d2 = Navigation.distance_to(shooter, b)
		if d2 > radius:
			continue
		var score2 := d2 + (6.0 if b.def.get("wall", false) else 2.0) - (1.5 if b.armed else 0.0)
		if score2 < best_score:
			best_score = score2
			best = b
	return best
