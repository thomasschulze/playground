class_name Navigator
extends RefCounted
## Automatische Fortbewegung: Pfadplanung, Reise zu Zielfeldern und Auto-Erkunden (src/game/navigator.js).
## Steuert das Spiel nur über dessen öffentliche Befehle.

const TileTable = preload("res://scripts/data/tiles.gd")

const EXPLORE_OK := "ok"
const EXPLORE_STOP := "stop"
const EXPLORE_DONE := "done"

var game: Game
## Laufende Reise {path: Array[Vector2i], i: int, goal: Vector2i} oder null.
var travel: Variant = null


func _init(p_game: Game) -> void:
	game = p_game


func cancel() -> void:
	travel = null


func is_travelling() -> bool:
	return travel != null


## Zielfeld der laufenden Reise oder null.
func travel_goal() -> Variant:
	return travel["goal"] if travel != null else null


## Folgt einem vorberechneten Pfad (nicht leer!) (z. B. bis neben ein Ziel).
func follow_path(path: Array) -> bool:
	travel = {"path": path, "i": 0, "goal": path[path.size() - 1]}
	return travel_step()


## Pfad zum Feld (x, y) oder null. Nicht begehbare Ziele (z. B. Truhe) werden bis daneben geplant.
func plan_path(x: int, y: int) -> Variant:
	var p := game.player
	var L := game.level
	if not L.in_bounds(x, y) or L.explored[y * L.w + x] == 0:
		return null
	var pass_fn := func(nx: int, ny: int) -> bool: return L.is_walkable(nx, ny) and L.actor_at(nx, ny) == null
	if x == p.x and y == p.y:
		return null
	if not L.is_walkable(x, y):
		return GridOps.find_path(L, p.x, p.y, x, y, pass_fn, 4000, true)
	return GridOps.find_path(L, p.x, p.y, x, y, pass_fn, 5000)


func start_travel(x: int, y: int) -> bool:
	var path: Variant = plan_path(x, y)
	if path == null or path.is_empty():
		game.log_text("Dorthin führt kein Weg.", "hint")
		return false
	if not game.hostiles_visible(true).is_empty():
		travel = null
		var n: Vector2i = path[0]
		return game.step(n.x - game.player.x, n.y - game.player.y)
	travel = {"path": path, "i": 0, "goal": Vector2i(x, y)}
	return travel_step()


func travel_step() -> bool:
	var t: Variant = travel
	if t == null or game.mode != "play":
		travel = null
		return false
	if not game.hostiles_visible(true).is_empty():
		travel = null
		return false
	var p := game.player
	if t["i"] >= t["path"].size():
		travel = null
		return false
	var n: Vector2i = t["path"][t["i"]]
	if not game.level.is_free(n.x, n.y):
		travel = null
		return false
	t["i"] += 1
	var hp := p.hp
	var done: bool = t["i"] >= t["path"].size()
	var ok := game.step(n.x - p.x, n.y - p.y)
	if not ok or p.hp < hp or done:
		travel = null
	return ok


## Ein Schritt Auto-Erkunden. Liefert "ok", "stop" oder "done".
func explore_step() -> String:
	if game.mode != "play":
		return "stop"
	if not game.hostiles_visible(true).is_empty():
		game.log_text("Gegner in Sicht – Auto-Erkunden pausiert.", "warn")
		return "stop"
	var p := game.player
	var L := game.level
	# sichtbare Beute zuerst (nächstgelegene, bei Gleichstand die zuerst genannte)
	var loot: Variant = null
	var loot_d := 0
	for g: Dictionary in L.items:
		if L.explored[g["y"] * L.w + g["x"]] != 0 and L.is_walkable(g["x"], g["y"]):
			var dd: int = Const.dist(Vector2i(g["x"], g["y"]), p)
			if loot == null or dd < loot_d:
				loot = Vector2i(g["x"], g["y"])
				loot_d = dd
	var pass_fn := func(x: int, y: int) -> bool: return L.is_walkable(x, y) and L.actor_at(x, y) == null and L.explored[y * L.w + x] != 0
	var d := GridOps.bfs(L, p.x, p.y, pass_fn, 200)
	var best: Variant = null
	var bd := 1000000000
	if loot != null:
		var k := d[loot.y * L.w + loot.x]
		if k > 0 and k < bd:
			bd = k
			best = loot
	if best == null:
		for y in range(1, L.h - 1):
			for x in range(1, L.w - 1):
				var i := y * L.w + x
				if d[i] <= 0:
					continue
				if L.tiles[i] == TileTable.T["AUSGANG"] or L.stairs.has("%d,%d" % [x, y]):
					continue
				var frontier := false
				for dir in Const.DIRS8:
					if L.explored[(y + dir.y) * L.w + x + dir.x] == 0:
						frontier = true
						break
				if frontier and d[i] < bd:
					bd = d[i]
					best = Vector2i(x, y)
	if best == null:
		game.log_text("Hier gibt es nichts mehr zu entdecken.", "hint")
		return "done"
	var path: Variant = GridOps.find_path(L, p.x, p.y, best.x, best.y, pass_fn, 6000)
	if path == null or path.is_empty():
		return "done"
	var hp := p.hp
	var ok := game.step(path[0].x - p.x, path[0].y - p.y)
	return "ok" if ok and p.hp >= hp else "stop"
