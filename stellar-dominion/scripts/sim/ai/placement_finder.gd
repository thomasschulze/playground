class_name PlacementFinder
extends RefCounted
## Platzsuche für KI-Strukturen.

var world: SimWorld
var player: int


func _init(w: SimWorld, p: int) -> void:
	world = w
	player = p


## Ein Feld Freiraum um den Fußabdruck (Mauern ausgenommen) hält Wege offen.
func has_margin(tx: int, ty: int, w: int, h: int) -> bool:
	var map := world.map
	for y in range(ty - 1, ty + h + 1):
		for x in range(tx - 1, tx + w + 1):
			if not map.in_bounds(x, y):
				continue
			var id := map.building_at[map.idx(x, y)]
			if id == 0:
				continue
			var b := world.get_entity(id)
			if b != null and not (b as Building).is_wall:
				return false
	return true


## Richtung (Radiant) von der Basis zur nächsten feindlichen Basis.
func front_angle(cx: float, cy: float) -> float:
	var best: Vector2 = Vector2.INF
	var best_d := INF
	for p in world.players:
		if p.defeated or not world.are_enemies(player, p.index):
			continue
		var c := world.base_center(p.index)
		var d := Geometry.distance(c.x, c.y, cx, cy)
		if d < best_d:
			best_d = d
			best = c
	if best == Vector2.INF:
		return atan2(float(world.map.h) / 2.0 - cy, float(world.map.w) / 2.0 - cx)
	return atan2(best.y - cy, best.x - cx)


## Platz `{tx, ty}` für den Typ oder leeres Dictionary.
func find(type: String) -> Dictionary:
	var def: Dictionary = BuildingDefs.BUILDINGS[type]
	var size: Array = def["size"]
	var w := int(size[0])
	var h := int(size[1])
	var c := world.base_center(player)
	if EntityClass.is_wall(def):
		return _find_wall_spot(c)
	var front := front_angle(c.x, c.y)
	var defensive: bool = def.get("weapon") != null
	var best: Dictionary = {}
	var best_score := INF
	var r := 4 if defensive else 2
	while r <= 13:
		var steps := maxi(8, Bits.js_round_i(float(r) * 6.3))
		for k in steps:
			var a := (float(k) / float(steps)) * PI * 2.0
			var tx := Bits.js_round_i(c.x + cos(a) * r - float(w) / 2.0)
			var ty := Bits.js_round_i(c.y + sin(a) * r - float(h) / 2.0)
			if not world.can_place(player, type, tx, ty):
				continue
			if not defensive and not has_margin(tx, ty, w, h):
				continue
			if not _exits_free(def, tx, ty):
				continue
			var score := float(r)
			if defensive:
				var da := absf(atan2(sin(a - front), cos(a - front)))
				score = absf(float(r) - 6.0) + da * 4.0
			elif EntityClass.has_dock(def):
				score += _resource_distance(float(tx) + float(w) / 2.0, float(ty) + float(h) / 2.0) * 0.6
			if score < best_score:
				best_score = score
				best = { "tx": tx, "ty": ty }
		if not best.is_empty() and not defensive and r > 4 and best_score < float(r) - 1.0:
			break
		r += 1
	return best


func _exits_free(def: Dictionary, tx: int, ty: int) -> bool:
	var map := world.map
	var spot: Variant = def.get("exit", def.get("dock"))
	if spot == null:
		return true
	var x := tx + int(spot[0])
	var y := ty + int(spot[1])
	if not map.in_bounds(x, y):
		return false
	var i := map.idx(x, y)
	return map.building_at[i] == 0 and map.is_passable(i, &"track")


func _resource_distance(x: float, y: float) -> float:
	var map := world.map
	var best := 30.0
	var rr := 14
	for ty in range(maxi(0, floori(y - rr)), mini(map.h, floori(y + rr))):
		for tx in range(maxi(0, floori(x - rr)), mini(map.w, floori(x + rr))):
			if map.resource[ty * map.w + tx] == 0:
				continue
			var d := Geometry.distance(tx, ty, x, y)
			if d < best:
				best = d
	return best


func _find_wall_spot(c: Vector2) -> Dictionary:
	var front := front_angle(c.x, c.y)
	var fx := Bits.js_round_i(cos(front))
	var fy := Bits.js_round_i(sin(front))
	for t in world.buildings:
		if t.dead or t.owner != player or not t.armed:
			continue
		var spots := [[t.tx + fx, t.ty + fy], [t.tx + fx - fy, t.ty + fy + fx], [t.tx + fx + fy, t.ty + fy - fx]]
		for s: Array in spots:
			if world.can_place(player, "wall", s[0], s[1]):
				return { "tx": s[0], "ty": s[1] }
	return {}
