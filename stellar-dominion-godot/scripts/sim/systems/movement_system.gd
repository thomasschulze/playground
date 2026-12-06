class_name MovementSystem
extends RefCounted
## Bewegt Einheiten entlang ihrer Pfade. Bodeneinheiten reservieren jeweils ein Feld (map.unit_at);
## Flieger und Bestien bewegen sich frei.

const VEHICLE_TURN_RATE := 5.5  # rad/s
const AIR_TURN_RATE := 4.0
const PATH_BUDGET_PER_TICK := 10
const ALIGN_TOLERANCE := 0.4

var world: SimWorld
var cursor := 0


func _init(w: SimWorld) -> void:
	world = w


func update(dt: float) -> void:
	_process_path_requests()
	var units := world.units
	for i in units.size():
		var u := units[i]
		if u.dead or u.is_dropship:
			continue
		if u.is_air:
			_step_air(u, dt)
		elif u.move_class == EntityClass.MOVE_BEAST:
			_step_free(u, dt)
		else:
			_step_ground(u, dt)
	_separate_air(dt)


func _process_path_requests() -> void:
	var units := world.units
	var n := units.size()
	if n == 0:
		return
	var budget := PATH_BUDGET_PER_TICK
	var k := 0
	while k < n and budget > 0:
		var u := units[(cursor + k) % n]
		k += 1
		if u.dead or u.nav == null or not u.nav.needs_path:
			continue
		var start := world.map.tile_index_at(u.x, u.y) if u.move_class == EntityClass.MOVE_BEAST else Navigation.nav_start_tile(u)
		var extra := _avoid_cost_for(u) if u.nav.avoid else Callable()
		u.nav.path = world.pathfinder.find_path(start, u.nav.goal, u.move_class, extra)
		u.nav.has_path = true
		u.nav.idx = 0
		u.nav.needs_path = false
		budget -= 1
	cursor = (cursor + k) % n


## Zusatzkosten für Felder mit stehenden Einheiten (nach einer Blockade).
func _avoid_cost_for(u: Unit) -> Callable:
	var unit_at := world.map.unit_at
	return func(i: int) -> float:
		var id := unit_at[i]
		if id == 0 or id == u.id:
			return 0.0
		var o := world.get_entity(id)
		return 8.0 if (o != null and not o.is_building and (o as Unit).nav == null) else 1.5


func _step_ground(u: Unit, dt: float) -> void:
	var map := world.map
	var nav := u.nav
	if u.next_tile < 0:
		if nav == null or nav.needs_path or not nav.has_path:
			u.moving = false
			return
		if nav.idx >= nav.path.size():
			_finish(u)
			return
		var next := nav.path[nav.idx]
		if not map.is_passable(next, u.move_class):
			nav.needs_path = true
			u.moving = false
			return
		var occ := map.unit_at[next]
		if occ != 0 and occ != u.id:
			_handle_blocked(u, next, occ, dt)
			return
		var w := map.w
		var tx := float(next % w) + 0.5
		var ty := float(next / w) + 0.5
		var ang := atan2(ty - u.y, tx - u.x)
		if u.is_vehicle:
			u.facing = Geometry.rotate_toward(u.facing, ang, VEHICLE_TURN_RATE * dt)
			if absf(Geometry.angle_diff(u.facing, ang)) > ALIGN_TOLERANCE:
				u.moving = false
				return
		else:
			u.facing = ang
		map.unit_at[next] = u.id
		u.next_tile = next
		nav.idx += 1
		nav.wait = 0.0
	_advance(u, dt)


func _advance(u: Unit, dt: float) -> void:
	var map := world.map
	var w := map.w
	var next := u.next_tile
	var tx := float(next % w) + 0.5
	var ty := float(next / w) + 0.5
	var dx := tx - u.x
	var dy := ty - u.y
	var d := sqrt(dx * dx + dy * dy)
	var sp := map.speed_at(next, u.move_class)
	if sp == 0.0:
		sp = map.terrain_speed(next, u.move_class)
	if sp == 0.0:
		sp = 0.5
	var terrain_factor := maxf(0.3, sp)
	var step := u.speed * terrain_factor * dt
	if d > 0.001:
		var ang := atan2(dy, dx)
		u.facing = Geometry.rotate_toward(u.facing, ang, VEHICLE_TURN_RATE * dt) if u.is_vehicle else ang
	u.moving = true
	u.anim_time += dt
	if d <= step:
		u.x = tx
		u.y = ty
		if u.tile >= 0 and map.unit_at[u.tile] == u.id:
			map.unit_at[u.tile] = 0
		u.tile = next
		u.next_tile = -1
	else:
		u.x += (dx / d) * step
		u.y += (dy / d) * step


func _handle_blocked(u: Unit, _next: int, occ: int, dt: float) -> void:
	var nav := u.nav
	var other := world.get_entity(occ)
	u.moving = false
	var last_step := nav.idx == nav.path.size() - 1
	var other_unit: Unit = null
	if other != null and not other.is_building:
		other_unit = other as Unit
	var other_still := other_unit != null and other_unit.next_tile < 0 and other_unit.nav == null
	if last_step and other_still:
		_finish(u)
		return
	if other_still and other_unit.owner == u.owner and other_unit.order == null:
		var avoid := {}
		for k in range(nav.idx, mini(nav.idx + 4, nav.path.size())):
			avoid[nav.path[k]] = true
		avoid[u.tile] = true
		var dest := Navigation.free_neighbour(world, other_unit.tile, other_unit.move_class, avoid)
		if dest >= 0:
			Navigation.set_destination(world, other_unit, dest)
	nav.wait += dt
	var patience := 0.5 if other_still else 1.0
	if nav.wait > patience:
		nav.wait = 0.0
		nav.repaths += 1
		if nav.repaths > 8:
			_finish(u)
			return
		nav.needs_path = true
		nav.avoid = true


func _finish(u: Unit) -> void:
	u.nav = null
	u.moving = false


func _step_air(u: Unit, dt: float) -> void:
	var nav := u.nav
	if nav == null or not nav.has_air:
		u.moving = false
		return
	var dx := nav.air_x - u.x
	var dy := nav.air_y - u.y
	var d := sqrt(dx * dx + dy * dy)
	if d < 0.05:
		u.nav = null
		u.moving = false
		return
	var ang := atan2(dy, dx)
	u.facing = Geometry.rotate_toward(u.facing, ang, AIR_TURN_RATE * dt)
	var step := minf(d, u.speed * dt)
	u.x += (dx / d) * step
	u.y += (dy / d) * step
	u.moving = true
	u.anim_time += dt


## Pfadfolgen ohne Feldreservierung (Bestien).
func _step_free(u: Unit, dt: float) -> void:
	var nav := u.nav
	if nav == null or nav.needs_path or not nav.has_path:
		u.moving = false
		return
	if nav.idx >= nav.path.size():
		u.nav = null
		u.moving = false
		return
	var w := world.map.w
	var next := nav.path[nav.idx]
	if not world.map.is_passable(next, u.move_class):
		nav.needs_path = true
		return
	var tx := float(next % w) + 0.5
	var ty := float(next / w) + 0.5
	var dx := tx - u.x
	var dy := ty - u.y
	var d := sqrt(dx * dx + dy * dy)
	var speed_mul := u.beast.speed_mul if u.beast != null else 1.0
	var step := u.speed * dt * speed_mul
	if d > 0.001:
		u.facing = Geometry.rotate_toward(u.facing, atan2(dy, dx), 6.0 * dt)
	u.moving = true
	u.anim_time += dt
	if d <= step:
		u.x = tx
		u.y = ty
		nav.idx += 1
	else:
		u.x += (dx / d) * step
		u.y += (dy / d) * step


## Verhindert, dass schwebende Flieger auf demselben Punkt stapeln.
func _separate_air(dt: float) -> void:
	var air: Array[Unit] = []
	for u in world.units:
		if u.is_air and not u.dead and not u.is_dropship:
			air.append(u)
	for i in air.size():
		for j in range(i + 1, air.size()):
			var a := air[i]
			var b := air[j]
			var dx := b.x - a.x
			var dy := b.y - a.y
			var d := sqrt(dx * dx + dy * dy)
			if d < 0.7 and d > 0.0001:
				var push := (0.7 - d) * 1.5 * dt
				a.x -= (dx / d) * push
				a.y -= (dy / d) * push
				b.x += (dx / d) * push
				b.y += (dy / d) * push
			elif d <= 0.0001:
				b.x += 0.05
	var map := world.map
	for u in air:
		u.x = maxf(0.3, minf(float(map.w) - 0.3, u.x))
		u.y = maxf(0.3, minf(float(map.h) - 0.3, u.y))
