class_name Navigation
extends RefCounted
## Navigationshelfer für Aufträge, Ernte, KI und Befehle. Einheiten bewegen sich Feld für Feld;
## `nav` hält Ziel und Pfad.


## Startfeld für einen neuen Pfad: das Feld, zu dem die Einheit unterwegs ist, sonst das aktuelle.
static func nav_start_tile(u: Unit) -> int:
	return u.next_tile if u.next_tile >= 0 else u.tile


## Setzt ein Bodenziel (Pfad berechnet das MovementSystem) bzw. eine Luftposition für Flieger.
static func set_destination(world: SimWorld, u: Unit, goal_tile: int, avoid: bool = false) -> void:
	var n := Nav.new()
	n.goal = goal_tile
	n.avoid = avoid
	if u.is_air or u.move_class == EntityClass.MOVE_BEAST:
		var c := world.map.tile_center(goal_tile)
		n.needs_path = false
		n.has_air = true
		n.air_x = c.x
		n.air_y = c.y
		if u.move_class == EntityClass.MOVE_BEAST:
			n.needs_path = true
	u.nav = n


## Setzt eine genaue Luftposition.
static func set_air_destination(u: Unit, px: float, py: float) -> void:
	var n := Nav.new()
	n.needs_path = false
	n.has_air = true
	n.air_x = px
	n.air_y = py
	u.nav = n


## Hält am nächsten Feldmittelpunkt an.
static func halt_nav(u: Unit) -> void:
	if u.nav == null:
		return
	if u.is_air or u.next_tile < 0:
		u.nav = null
		return
	u.nav.path = PackedInt32Array()
	u.nav.has_path = true
	u.nav.idx = 0
	u.nav.needs_path = false


## Verwirft Auftrag und Ziel; die aktuelle Position wird Wachposten.
static func hold_position(u: Unit) -> void:
	u.order = null
	u.target_id = 0
	u.guard_x = u.x
	u.guard_y = u.y


## Steht still am Feldmittelpunkt ohne Navigation.
static func is_nav_idle(u: Unit) -> bool:
	return u.nav == null and u.next_tile < 0


## Kantenabstand von einer Einheit zu einer Entity (Gebäude: Abstand zum Fußabdruck).
static func distance_to(u: Entity, e: Entity) -> float:
	if e.is_building:
		var b := e as Building
		return Geometry.distance_to_rect(u.x, u.y, b.tx, b.ty, b.w, b.h)
	var dx := e.x - u.x
	var dy := e.y - u.y
	return sqrt(dx * dx + dy * dy)


## Nächstes Feld (Ringsuche) um (x,y), das für `move_class` passierbar und frei von Bodeneinheiten ist.
## `reject`: optionales Callable(i) -> bool. Liefert -1, wenn nichts gefunden wurde.
static func nearest_free_tile(world: SimWorld, x: float, y: float, move_class: StringName, max_r: int = 6, reject: Callable = Callable()) -> int:
	var map := world.map
	var cx := floori(x)
	var cy := floori(y)
	var has_reject := reject.is_valid()
	for r in range(0, max_r + 1):
		var best := -1
		var best_d := INF
		for oy in range(-r, r + 1):
			for ox in range(-r, r + 1):
				if maxi(absi(ox), absi(oy)) != r:
					continue
				var tx := cx + ox
				var ty := cy + oy
				if not map.in_bounds(tx, ty):
					continue
				var i := map.idx(tx, ty)
				if not map.is_passable(i, move_class) or map.unit_at[i] != 0:
					continue
				if has_reject and reject.call(i):
					continue
				var d := float(ox * ox + oy * oy)
				if d < best_d:
					best_d = d
					best = i
		if best >= 0:
			return best
	return -1


## Bestes passierbares Feld neben dem Fußabdruck eines Gebäudes (nächstes zur Einheit);
## besetzte Felder werden akzeptiert, aber bestraft.
static func tile_next_to_building(world: SimWorld, u: Unit, b: Building) -> int:
	var map := world.map
	var best := -1
	var best_score := INF
	for yy in range(b.ty - 1, b.ty + b.h + 1):
		for xx in range(b.tx - 1, b.tx + b.w + 1):
			if xx >= b.tx and xx < b.tx + b.w and yy >= b.ty and yy < b.ty + b.h:
				continue
			if not map.in_bounds(xx, yy):
				continue
			var i := map.idx(xx, yy)
			if not map.is_passable(i, u.move_class):
				continue
			var occ := map.unit_at[i]
			var dx := xx + 0.5 - u.x
			var dy := yy + 0.5 - u.y
			var score := sqrt(dx * dx + dy * dy)
			if occ != 0 and occ != u.id:
				score += 6.0
			if score < best_score:
				best_score = score
				best = i
	return best


## Feld, auf dem eine Einheit stehen kann, um die Entity zu erreichen.
static func approach_tile(world: SimWorld, u: Unit, target: Entity) -> int:
	if target.is_building:
		var t := tile_next_to_building(world, u, target as Building)
		if t >= 0:
			return t
		return world.map.tile_index_at(target.x, target.y)
	return world.map.tile_index_at(target.x, target.y)


## Freies passierbares Nachbarfeld von `tile` (zum Ausweichen), ohne Felder aus `avoid_set` (Dictionary tile → true).
static func free_neighbour(world: SimWorld, tile: int, move_class: StringName, avoid_set: Dictionary) -> int:
	var map := world.map
	var w := map.w
	var x := tile % w
	var y := tile / w
	var start := world.rng.int_range(0, 7)
	for k in 8:
		var d := (start + k) % 8
		var nx := x + Geometry.DIR_X[d]
		var ny := y + Geometry.DIR_Y[d]
		if not map.in_bounds(nx, ny):
			continue
		var ni := ny * w + nx
		if avoid_set.has(ni):
			continue
		if not map.is_passable(ni, move_class) or map.unit_at[ni] != 0:
			continue
		if d >= 4 and (not map.is_passable(y * w + nx, move_class) or not map.is_passable(ny * w + x, move_class)):
			continue
		return ni
	return -1
