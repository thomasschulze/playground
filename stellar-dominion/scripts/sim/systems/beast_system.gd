class_name BeastSystem
extends RefCounted
## Planetenbestien: streifen unterirdisch über weichem Gelände, werden von fahrenden Fahrzeugen und
## arbeitenden Erntern angelockt, tauchen auf, um sie zu verschlingen, und ziehen sich verwundet zurück.
## Fels ist sicher.

const HUNT_RADIUS := 9.0
const SANCTUARY_MARGIN := 7.0
const SCAN_INTERVAL := 1.5
const DIGEST_MIN := 30.0
const DIGEST_MAX := 48.0
## Bestien bleiben zu Missionsbeginn ruhig, damit Spieler ihre Wirtschaft aufbauen können.
const INITIAL_REST_MIN := 150.0
const INITIAL_REST_MAX := 260.0

var world: SimWorld


func _init(w: SimWorld) -> void:
	world = w


func update(dt: float) -> void:
	for u in world.units:
		if u.dead or not u.is_beast:
			continue
		if u.beast == null:
			u.beast = BeastState.new()
			u.beast.mode = &"digest"
			u.beast.timer = world.rng.range_f(INITIAL_REST_MIN, INITIAL_REST_MAX)
		var b := u.beast
		b.timer -= dt
		b.scan -= dt
		if b.hurt and not u.submerged:
			_retreat(u, b)
		b.hurt = false
		match b.mode:
			&"roam":
				_roam(u, b, true)
			&"digest":
				u.hp = minf(u.max_hp, u.hp + 8.0 * dt)
				_roam(u, b, false)
				if b.timer <= 0.0:
					b.mode = &"roam"
			&"hunt":
				_hunt(u, b)
			&"surface":
				_emerge(u, b)
			&"rest":
				if b.timer <= 0.0:
					u.submerged = true
					b.mode = &"digest"
					b.timer = world.rng.range_f(DIGEST_MIN, DIGEST_MAX)
			_:
				b.mode = &"roam"
		u.state = "eat" if (b.mode == &"surface" or b.mode == &"rest") else String(b.mode)


func _roam(u: Unit, b: BeastState, hunting: bool) -> void:
	u.submerged = true
	b.speed_mul = 0.8
	if u.nav == null:
		var tile := _random_beast_tile(u.x, u.y, 12.0)
		if tile >= 0:
			Navigation.set_destination(world, u, tile)
	if hunting and b.scan <= 0.0:
		b.scan = SCAN_INTERVAL
		var prey := _find_prey(u)
		if prey != null:
			b.mode = &"hunt"
			b.victim_id = prey.id
			b.scan = 0.0


func _hunt(u: Unit, b: BeastState) -> void:
	var v := world.get_entity(b.victim_id) as Unit
	if v == null or v.dead or not _on_beast_terrain(v) or _near_start_zone(v):
		b.mode = &"roam"
		u.nav = null
		return
	b.speed_mul = 1.35
	var d := Geometry.distance(v.x, v.y, u.x, u.y)
	if d < 0.9:
		u.nav = null
		u.submerged = false
		b.mode = &"surface"
		b.timer = 0.8
		world.emit(Protocol.Event.BEAST_SURFACED, { "id": u.id, "x": u.x, "y": u.y })
		return
	if b.scan <= 0.0 or u.nav == null:
		b.scan = 0.6
		Navigation.set_destination(world, u, world.map.tile_index_at(v.x, v.y))
	if d > HUNT_RADIUS + 4.0:
		b.mode = &"roam"


func _emerge(u: Unit, b: BeastState) -> void:
	if b.timer > 0.0:
		return
	var v := world.get_entity(b.victim_id) as Unit
	if v != null and not v.dead and Geometry.distance(v.x, v.y, u.x, u.y) < 1.5 and _on_beast_terrain(v):
		world.emit(Protocol.Event.BEAST_ATE, { "id": u.id, "x": v.x, "y": v.y, "victimEntityType": v.type, "victimOwner": v.owner })
		world.consume_unit(v, Const.NEUTRAL)
	b.mode = &"rest"
	b.timer = 2.2


func _retreat(u: Unit, b: BeastState) -> void:
	u.submerged = true
	b.mode = &"digest"
	b.timer = DIGEST_MAX + 10.0
	var tile := _random_beast_tile(u.x, u.y, 20.0, 10.0)
	if tile >= 0:
		Navigation.set_destination(world, u, tile)


func _on_beast_terrain(v: Unit) -> bool:
	var map := world.map
	if not v.occupies_grid:
		return false
	var i := map.tile_index_at(v.x, v.y)
	return map.is_beast_terrain(i) and map.building_at[i] == 0


func _find_prey(u: Unit) -> Unit:
	var best: Unit = null
	var best_score := INF
	for v in world.units:
		if v.dead or v.owner == Const.NEUTRAL or not v.occupies_grid:
			continue
		if not (v.moving or v.harvesting):
			continue
		if not _on_beast_terrain(v) or _near_start_zone(v):
			continue
		var d := Geometry.distance(v.x, v.y, u.x, u.y)
		if d > HUNT_RADIUS:
			continue
		var score := d - (3.0 if v.is_harvester else 0.0) - (1.0 if v.is_vehicle else 0.0)
		if score < best_score:
			best_score = score
			best = v
	return best


## Startzonen und ihre Umgebung sind Schutzgebiet (die seismischen Schutzanlagen der Kolonisten).
func _near_start_zone(v: Unit) -> bool:
	for z in world.map.zones:
		if Geometry.distance(float(z["x"]) + 0.5, float(z["y"]) + 0.5, v.x, v.y) < float(z["radius"]) + SANCTUARY_MARGIN:
			return true
	return false


## Zufälliges für Bestien passierbares Feld im Radius (mindestens `min_r` entfernt) oder -1.
func _random_beast_tile(x: float, y: float, radius: float, min_r: float = 3.0) -> int:
	var map := world.map
	var comp := world.pathfinder.component_of(&"beast", map.tile_index_at(x, y))
	for tries in 30:
		var a := world.rng.range_f(0.0, PI * 2.0)
		var r := world.rng.range_f(min_r, radius)
		var tx := floori(x + cos(a) * r)
		var ty := floori(y + sin(a) * r)
		if not map.in_bounds(tx, ty):
			continue
		var i := map.idx(tx, ty)
		if not map.is_passable(i, &"beast"):
			continue
		if comp != 0 and world.pathfinder.component_of(&"beast", i) != comp:
			continue
		return i
	return -1
