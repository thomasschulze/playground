class_name Populate
extends RefCounted
## Setzt Treppen, Props, Lichter und Gegner auf bereits gegrabenes Gelände (src/world/gen/populate.js).
## Reihenfolge der RNG-Aufrufe unverändert lassen!

const TileTable = preload("res://scripts/data/tiles.gd")
const EnemyTable = preload("res://scripts/data/enemies.gd")
const T = TileTable.T

const RING: Array[Vector2i] = [Vector2i(0, -1), Vector2i(1, -1), Vector2i(1, 0), Vector2i(1, 1), Vector2i(0, 1), Vector2i(-1, 1), Vector2i(-1, 0), Vector2i(-1, -1)]
const WALL_DIRS: Array[Vector2i] = [Vector2i(0, -1), Vector2i(-1, 0), Vector2i(1, 0), Vector2i(0, 1)]
const LIGHT_PROPS := {
	"tonnenfeuer": ["#ff8a3a", 6, 1, 0.22], "laterne": ["#ffd9a0", 7, 0.9, 0.08], "schrein": ["#4fe0d0", 4, 0.9, 0.05],
	"terminal": ["#6fe8ff", 4, 0.8, 0.1], "konsole": ["#5cf0c0", 3.5, 0.55, 0.15], "servertuerm": ["#4fa8ff", 3.5, 0.55, 0.12],
	"truhe": ["#ffd24a", 2.5, 0.35, 0.05],
}

var _L: Level
var _rng: Rng
var _taken := {}
var _free_cells: Array[Vector2i] = []


## res = Ergebnis von CaveGen/RoomsGen; ctx = {spec, dk, floor, last, boss_killed}. `rng` ist der Generator-RNG (res["rng"]).
static func run(L: Level, res: Dictionary, ctx: Dictionary) -> void:
	var p := Populate.new()
	p._populate(L, res, ctx)


func _walk(x: int, y: int) -> bool:
	return _L.tile_walks(x, y)


func _populate(L: Level, res: Dictionary, ctx: Dictionary) -> void:
	_L = L
	_rng = res["rng"]
	var spec: Dictionary = ctx["spec"]
	var dk: String = ctx["dk"]
	var floor_no: int = ctx["floor"]
	var last: bool = ctx["last"]
	var w := L.w
	var biome: String = spec["ambient"]
	var cells: Array[Vector2i] = res["cells"] if res.has("cells") else _collect_cells()

	# ---- Start / Ziel
	var start: Vector2i
	var goal: Vector2i
	if res.has("rooms"):
		start = Vector2i(res["start"]["cx"], res["start"]["cy"])
		goal = Vector2i(res["far"]["cx"], res["far"]["cy"])
	else:
		var a: Vector2i = cells[int(floor(_rng.next() * float(cells.size())))]
		var d0 := GridOps.bfs(L, a.x, a.y, _walk)
		var far1 := a
		var m := 0
		for c in cells:
			var d := d0[c.y * w + c.x]
			if d > m:
				m = d
				far1 = c
		var d1 := GridOps.bfs(L, far1.x, far1.y, _walk)
		var far2 := far1
		m = 0
		for c in cells:
			var d := d1[c.y * w + c.x]
			if d > m:
				m = d
				far2 = c
		start = far1
		goal = far2
	# Treppe auf (zurück)
	var up_to := "lager" if floor_no == 0 else "%s:%d" % [dk, floor_no - 1]
	var up := _place_stair(start, T["TREPPE_AUF"], up_to, "Zurück ins Lager" if floor_no == 0 else "Treppe aufwärts")
	var east := _walk(up.x + 1, up.y)
	var west := _walk(up.x - 1, up.y)
	L.spawn = Vector2i(up.x + (1 if east else (-1 if west else 0)), up.y + (0 if (east or west) else 1))
	if not last:
		_place_stair(goal, T["TREPPE_AB"], "%s:%d" % [dk, floor_no + 1], "Treppe abwärts")
	var boss_dead: bool = ctx["boss_killed"].get(spec["boss"], false)

	# ---- Wandvarianten & Tiefe
	_decorate_walls(biome)

	# ---- Props
	for c in cells:
		if _walk(c.x, c.y) and Const.dist(c, up) > 3 and not L.stairs.has("%d,%d" % [c.x, c.y]):
			_free_cells.append(c)
	_rng.shuffle(_free_cells)
	var area := float(_free_cells.size())
	var wall_adj := func(c: Vector2i) -> bool:
		for d in WALL_DIRS:
			if L.is_wall(c.x + d.x, c.y + d.y):
				return true
		return false
	var any := func(_c: Vector2i) -> bool: return true
	if biome == "ruinen":
		_take("wrack", area / 55.0)
		_take("fels", area / 40.0)
		_take("baum", area / 45.0, func(c: Vector2i) -> bool: return L.tile_at(c.x, c.y) == T["GRAS"])
		_take("busch", area / 22.0, func(c: Vector2i) -> bool: return L.tile_at(c.x, c.y) == T["GRAS"] or _rng.chance(0.2))
		_take("fass", area / 90.0, wall_adj)
		_take("kiste", area / 110.0, wall_adj)
		_take("knochen", area / 90.0)
		_take("schrott", area / 50.0)
		_take("trummer", area / 40.0)
		_take("pfuetze", area / 60.0)
		_take("kabel", area / 90.0)
		_take("laterne", area / 120.0)
		_take("tonnenfeuer", maxf(1.0, floorf(area / 380.0)), wall_adj)
		_take("graffiti", area / 140.0, wall_adj, func() -> Dictionary: return {"text": _rng.pick(["„MAMA SIEHT DICH\"", "„Update verweigert!\"", "„Hier war Karl. Karl ist weg.\"", "„Roboter sind auch nur Toaster mit Ehrgeiz\""])})
	elif biome == "fabrik":
		_take("fass", area / 55.0, wall_adj)
		_take("kiste", area / 50.0, wall_adj)
		_take("rohr", area / 80.0, wall_adj)
		_take("foerderband", area / 85.0)
		_take("konsole", area / 90.0, wall_adj)
		_take("kabel", area / 45.0)
		_take("schrott", area / 70.0)
		_take("pfuetze", area / 90.0)
		_take("knochen", area / 160.0)
		_take("schild", area / 150.0, wall_adj, func() -> Dictionary: return {"text": _rng.pick(["„Sicherheit geht vor. Ihre nicht.\"", "„Seit 0 Tagen ohne Arbeitsunfall (Mensch).\"", "„Bitte Helm tragen. Wir bedauern den Kopf.\""])})
	else:
		_take("servertuerm", area / 38.0, wall_adj)
		_take("konsole", area / 55.0, wall_adj)
		_take("kabel", area / 22.0)
		_take("terminal", area / 110.0, wall_adj)
		_take("kern", 0.0)
		_take("schild", area / 200.0, wall_adj, func() -> Dictionary: return {"text": _rng.pick(["„Betreten für Menschen verboten. Auch für alle anderen.\"", "„Mama weiß alles.\""])})
	_take("truhe", float(maxi(2, JsMath.round(area / 150.0))), any)
	_take("schrein", 1.0, func(c: Vector2i) -> bool: return Const.dist(c, up) > 8)

	# ---- Lichter
	for p in L.props:
		if LIGHT_PROPS.has(p["type"]):
			var col: Array = LIGHT_PROPS[p["type"]]
			L.add_light(p["x"], p["y"], float(col[1]), col[0], float(col[2]), float(col[3]))
	for key in L.stairs:
		var parts: PackedStringArray = key.split(",")
		var st: Dictionary = L.stairs[key]
		L.add_light(int(parts[0]), int(parts[1]), 5.0, "#8fd0ff" if (st["to"] == "lager" or key == "%d,%d" % [up.x, up.y]) else "#ffb060", 0.9, 0.05)
	# zusätzliche Wandlampen / Neonlicht
	var wall_lamps := JsMath.round(area / (180.0 if biome == "ruinen" else 90.0))
	var lamp_color: Array
	if biome == "kern":
		lamp_color = ["#ff3a4a", "#4fa8ff", "#7fffe0"]
	elif biome == "fabrik":
		lamp_color = ["#ffb04a", "#ff5a3a", "#ffe9a0"]
	else:
		lamp_color = ["#ff5a4a", "#7fe0ff", "#ffd08a"]
	var lamps := 0
	var lamp_cells: Array[Vector2i] = _free_cells.duplicate()
	_rng.shuffle(lamp_cells)
	for c in lamp_cells:
		if lamps >= wall_lamps:
			break
		if not wall_adj.call(c):
			continue
		var lr := _rng.int_in(4, 7)
		var lc: String = _rng.pick(lamp_color)
		var lf := _rng.float_in(0.05, 0.25)
		L.add_light(c.x, c.y, float(lr), lc, 0.85, lf, {"wall": true})
		lamps += 1

	# ---- Gegner
	var pool: Array = []
	for e in EnemyTable.SPAWN_POOLS.get(biome, EnemyTable.SPAWN_POOLS["ruinen"]):
		if floor_no >= e[2] and floor_no <= e[3] + 3:
			pool.append([e[0], e[1]])
	var groups := JsMath.round(area / 85.0 * (1.0 + float(floor_no) * 0.12))
	var safe_r := 9
	var placed_groups := 0
	var spot_cells: Array[Vector2i] = _free_cells.duplicate()
	_rng.shuffle(spot_cells)
	var spots: Array[Vector2i] = []
	for c in spot_cells:
		if Const.dist(c, L.spawn) > safe_r:
			spots.append(c)
	for c in spots:
		if placed_groups >= groups:
			break
		if not L.is_free(c.x, c.y) or _taken.has(c.y * w + c.x):
			continue
		var kind: String = _rng.weighted(pool)
		var size: int
		if kind in ["wachhund", "schrottratte", "drohne"]:
			size = _rng.int_in(2, 4)
		elif kind == "abrissbot":
			size = 1
		else:
			size = _rng.int_in(1, 3)
		var placed := 0
		var i := 0
		while i < size * 3 and placed < size:
			var x := c.x + _rng.int_in(-2, 2)
			var y := c.y + _rng.int_in(-2, 2)
			i += 1
			if not L.is_free(x, y) or Const.dist(Vector2i(x, y), L.spawn) <= safe_r or L.stairs.has("%d,%d" % [x, y]):
				continue
			var plus := 1 if _rng.chance(0.25) else 0
			var minus := 1 if _rng.chance(0.2) else 0
			var lvl := maxi(1, L.area_level + plus - minus)
			L.add_actor(Entities.make_enemy(kind, lvl, x, y, _rng))
			placed += 1
		if placed > 0:
			placed_groups += 1
	# Bossraum
	if last:
		var bc: Vector2i = Vector2i(res["far"]["cx"], res["far"]["cy"]) if (res.has("far") and res["far"] != null) else goal
		var spot := _nearest_floor(bc.x, bc.y, func(x: int, y: int) -> bool: return L.is_free(x, y))
		# Boss-Arena freiräumen
		for pr in L.props:
			if Const.dist(pr, spot) <= 4:
				L.kill_prop(pr)
		L.purge_dead_props()
		var kept_lights: Array[Dictionary] = []
		for l in L.lights:
			if Const.dist(l, spot) > 4 or l.get("wall", false):
				kept_lights.append(l)
		L.lights = kept_lights
		var kept_actors: Array[Actor] = []
		for a in L.actors:
			if Const.dist(a, spot) > 5 or a.kind != "enemy":
				kept_actors.append(a)
		L.actors = kept_actors
		if not boss_dead:
			var b := Entities.make_enemy(spec["boss"], L.area_level + 1, spot.x, spot.y, _rng, {"state": "idle"})
			L.add_actor(b)
		var glow := "#ff3a3a" if biome == "kern" else ("#ff9a3a" if biome == "fabrik" else "#ff6a3a")
		L.add_light(spot.x, spot.y, 9.0, glow, 0.9, 0.1)
		L.meta["bossAt"] = {"x": spot.x, "y": spot.y}
	L.meta["ambient"] = biome
	L.meta.erase("rooms")  # Raumliste wird nicht gespeichert


func _collect_cells() -> Array[Vector2i]:
	var out: Array[Vector2i] = []
	for y in _L.h:
		for x in _L.w:
			if _L.tile_walks(x, y):
				out.append(Vector2i(x, y))
	return out


func _nearest_floor(x: int, y: int, ok: Callable) -> Vector2i:
	for r in 20:
		for dy in range(-r, r + 1):
			for dx in range(-r, r + 1):
				if maxi(absi(dx), absi(dy)) != r:
					continue
				if _L.in_bounds(x + dx, y + dy) and ok.call(x + dx, y + dy):
					return Vector2i(x + dx, y + dy)
	return Vector2i(x, y)


func _place_stair(pos: Vector2i, type: int, to: String, label: String) -> Vector2i:
	var spot := _nearest_floor(pos.x, pos.y, func(x: int, y: int) -> bool: return _walk(x, y) and not _L.stairs.has("%d,%d" % [x, y]))
	_L.set_tile(spot.x, spot.y, type)
	_L.stairs["%d,%d" % [spot.x, spot.y]] = {"to": to, "label": label}
	return spot


func _decorate_walls(biome: String) -> void:
	var fseed := float(_L.seed_value)
	for y in _L.h:
		for x in _L.w:
			if not _L.is_wall(x, y):
				continue
			var nf := _walk(x, y + 1) or _walk(x, y - 1) or _walk(x + 1, y) or _walk(x - 1, y)
			if biome == "fabrik" and nf and ValueNoise.fbm(float(x), float(y), 6.0, fseed + 3.0) > 0.55:
				_L.set_tile(x, y, T["ZIEGELWAND"])
			if biome == "kern" and nf and ValueNoise.fbm(float(x), float(y), 5.0, fseed + 3.0) > 0.7:
				_L.set_tile(x, y, T["METALLWAND"])


## Platziert bis zu n Props dieses Typs. n darf eine Bruchzahl sein (Vergleich `k >= n` wie in JS). data_fn liefert zusätzliche Felder.
func _take(type: String, n: float, cond: Callable = Callable(), data_fn: Callable = Callable()) -> void:
	var w := _L.w
	var blocks: bool = TileTable.PROP_DEFS[type]["blocks"]
	var k := 0
	for c in _free_cells:
		if float(k) >= n:
			break
		var key := c.y * w + c.x
		if _taken.has(key) or not _walk(c.x, c.y) or _L.stairs.has("%d,%d" % [c.x, c.y]) or (cond.is_valid() and not cond.call(c)):
			continue
		if blocks and not _safe_to_block(c.x, c.y):
			continue
		_taken[key] = true
		_L.add_prop(type, c.x, c.y, data_fn.call() if data_fn.is_valid() else {})
		k += 1


## Ein blockierendes Prop darf die Karte lokal nicht zerteilen: freie Nachbarn müssen einen zusammenhängenden Bogen bilden.
func _safe_to_block(x: int, y: int) -> bool:
	var free: Array[bool] = []
	var count := 0
	var all_free := true
	for d in RING:
		var f := _L.is_walkable(x + d.x, y + d.y) or _L.stairs.has("%d,%d" % [x + d.x, y + d.y])
		free.append(f)
		if f:
			count += 1
		else:
			all_free = false
	var arcs := 0
	for i in 8:
		if free[i] and not free[(i + 7) % 8]:
			arcs += 1
	if all_free:
		return true
	return arcs <= 1 and count > 0
