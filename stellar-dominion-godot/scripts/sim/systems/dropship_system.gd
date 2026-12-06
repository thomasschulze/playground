class_name DropshipSystem
extends RefCounted
## Landungsschiffe fliegen vom nächsten Kartenrand ein, landen, entladen ihre Fracht Einheit für Einheit
## und starten wieder. Für den Missionsstart und für Verstärkung.

const CRUISE_ALTITUDE := 3.0
const LANDED_ALTITUDE := 0.1
const VERTICAL_SPEED := 1.6
const UNLOAD_INTERVAL := 0.55

var world: SimWorld


func _init(w: SimWorld) -> void:
	world = w


## Startet ein Landungsschiff. `cargo`: Einheitentypen. `announce`: meldet Verstärkung.
## `cargo_order`: Auftrag für entladene bewaffnete Einheiten (oder null).
func launch(owner: int, x: float, y: float, cargo: Array, announce: bool = false, cargo_order: Order = null) -> Unit:
	var map := world.map
	var land := _find_landing_spot(x, y)
	var lc := map.tile_center(land)
	var edge := _nearest_edge_point(lc.x, lc.y)
	var ship := world.add_unit("dropship", owner, edge.x, edge.y)
	ship.z = CRUISE_ALTITUDE
	ship.facing = atan2(lc.y - edge.y, lc.x - edge.x)
	var s := ShipState.new()
	s.land_x = lc.x
	s.land_y = lc.y
	s.exit_x = edge.x
	s.exit_y = edge.y
	for c in cargo:
		s.cargo.append(String(c))
	s.announce = announce
	s.cargo_order = cargo_order
	ship.ship = s
	world.emit(Protocol.Event.DROPSHIP_ARRIVED, { "id": ship.id, "x": lc.x, "y": lc.y, "owner": owner })
	return ship


## Einheiten, die noch an Bord ankommender Schiffe eines Besitzers sind.
func pending_cargo(owner: int) -> int:
	var n := 0
	for u in world.units:
		if not u.dead and u.is_dropship and u.owner == owner:
			n += u.ship.cargo.size()
	return n


func update(dt: float) -> void:
	for u in world.units:
		if u.dead or not u.is_dropship:
			continue
		_step_ship(u, u.ship, dt)


func _step_ship(u: Unit, b: ShipState, dt: float) -> void:
	b.timer -= dt
	match b.phase:
		&"approach":
			if _fly_to(u, b.land_x, b.land_y, dt):
				b.phase = &"descend"
		&"descend":
			u.z = maxf(LANDED_ALTITUDE, u.z - VERTICAL_SPEED * dt)
			u.moving = true
			if u.z <= LANDED_ALTITUDE:
				u.moving = false
				b.phase = &"unload"
				b.timer = 0.6
				u.state = "land"
				world.emit(Protocol.Event.DROPSHIP_LANDED, { "id": u.id, "x": u.x, "y": u.y, "owner": u.owner })
				if b.announce:
					world.emit(Protocol.Event.REINFORCEMENTS_ARRIVED, { "owner": u.owner })
		&"unload":
			u.state = "unload"
			if b.timer > 0.0:
				return
			if b.cargo.is_empty():
				b.phase = &"ascend"
				b.timer = 0.8
				world.emit(Protocol.Event.DROPSHIP_DEPARTED, { "id": u.id, "owner": u.owner })
				return
			if _unload_one(u, b):
				b.timer = UNLOAD_INTERVAL
			else:
				b.timer = 0.4
		&"ascend":
			if b.timer > 0.0:
				return
			u.state = "ascend"
			u.z = minf(CRUISE_ALTITUDE, u.z + VERTICAL_SPEED * dt)
			u.moving = true
			if u.z >= CRUISE_ALTITUDE:
				b.phase = &"depart"
		&"depart":
			if _fly_to(u, b.exit_x, b.exit_y, dt):
				world.remove_entity(u)
		_:
			b.phase = &"depart"


func _fly_to(u: Unit, x: float, y: float, dt: float) -> bool:
	var dx := x - u.x
	var dy := y - u.y
	var d := sqrt(dx * dx + dy * dy)
	u.moving = true
	u.anim_time += dt
	var step := u.speed * dt * minf(1.0, 0.35 + d / 4.0)
	if d <= step or d < 0.02:
		u.x = x
		u.y = y
		return true
	u.facing = Geometry.rotate_toward(u.facing, atan2(dy, dx), 2.0 * dt)
	u.x += (dx / d) * step
	u.y += (dy / d) * step
	return false


func _unload_one(u: Unit, b: ShipState) -> bool:
	var type := b.cargo[0]
	var ship_tile := world.map.tile_index_at(u.x, u.y)
	var air: bool = UnitDefs.UNITS[type]["move"] == "air"
	var unit := Spawning.spawn_unit_near(world, type, u.owner, u.x, u.y + (0.5 if air else 1.2), 6, func(i: int) -> bool: return i == ship_tile)
	if unit == null:
		return false
	b.cargo.remove_at(0)
	unit.facing = PI / 2.0
	if not unit.is_harvester and b.cargo_order != null and unit.armed:
		unit.order = b.cargo_order.copy()
	world.emit(Protocol.Event.UNIT_SPAWNED, { "id": unit.id, "entityType": type, "owner": u.owner, "x": unit.x, "y": unit.y })
	return true


## Feld nahe (x,y) mit freiem 3×3-Bereich kettenbefahrbaren Bodens (die Landefläche).
func _find_landing_spot(x: float, y: float) -> int:
	var map := world.map
	var pad_free := func(cx: int, cy: int, _r: int) -> Variant:
		for ty in range(cy - 1, cy + 2):
			for tx in range(cx - 1, cx + 2):
				if not map.in_bounds(tx, ty):
					return null
				var i := map.idx(tx, ty)
				if not map.is_passable(i, &"track") or map.building_at[i] != 0:
					return null
		return map.idx(cx, cy) + 1
	var spot: Variant = Geometry.ring_search(floori(x), floori(y), 11, pad_free)
	return int(spot) - 1 if spot else map.tile_index_at(x, y)


func _nearest_edge_point(x: float, y: float) -> Vector2:
	var map := world.map
	var off := 3.0
	# stabil sortiert nach Abstand (bei Gleichstand gewinnt die frühere Option)
	var options: Array = [
		{ "d": x, "x": -off, "y": y },
		{ "d": float(map.w) - x, "x": float(map.w) + off, "y": y },
		{ "d": y, "x": x, "y": -off },
		{ "d": float(map.h) - y, "x": x, "y": float(map.h) + off },
	]
	var best: Dictionary = options[0]
	for o: Dictionary in options:
		if float(o["d"]) < float(best["d"]):
			best = o
	return Vector2(best["x"], best["y"])
