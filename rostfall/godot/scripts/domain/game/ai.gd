class_name EnemyAi
extends RefCounted
## Gegner-KI: Zustände (schlafen/lauern/jagen), Fernkampf, Ansturm, Beschwörer und Bosse (src/game/ai.js).
## Alle Gefahrenfelder werden vorher angekündigt (`pending` + Signal `telegraph`) und erst im nächsten Zug des Gegners ausgelöst.

const EnemyTable = preload("res://scripts/data/enemies.gd")

const BARK_CHANCE := 0.28


## Darf von (ax,ay) nach (bx,by) angegriffen/gegangen werden (keine Ecken schneiden)?
static func adjacent_ok(L: Level, ax: int, ay: int, bx: int, by: int) -> bool:
	var dx := bx - ax
	var dy := by - ay
	if maxi(absi(dx), absi(dy)) != 1:
		return false
	if dx != 0 and dy != 0 and (not L.is_walkable(ax + dx, ay) or not L.is_walkable(ax, ay + dy)):
		return false
	return true


static func _hypot(dx: int, dy: int) -> float:
	return sqrt(float(dx * dx + dy * dy))


static func _bark(game: Game, a: Actor, force: bool = false) -> void:
	var t: Dictionary = EnemyTable.ENEMIES.get(a.tpl, {})
	if not t.has("barks") or not game.visible_to_player(a):
		return
	if force or game.rng.chance(BARK_CHANCE):
		game.events.bark.emit({"actor": a, "text": game.rng.pick(t["barks"])})


static func _step_toward(game: Game, a: Actor, tx: int, ty: int, adjacent: bool = true) -> bool:
	var L := game.level
	var pass_fn := func(x: int, y: int) -> bool: return L.is_walkable(x, y) and L.actor_at(x, y) == null
	var path: Variant = GridOps.find_path(L, a.x, a.y, tx, ty, pass_fn, 600, adjacent)
	if path != null and not path.is_empty():
		return game.move_actor(a, path[0].x, path[0].y)
	# Fallback: gierig
	var best: Variant = null
	var bd := float(Const.dist(a, Vector2i(tx, ty))) * 10.0 + 5.0
	for dir in Const.DIRS8:
		var nx := a.x + dir.x
		var ny := a.y + dir.y
		if not adjacent_ok(L, a.x, a.y, nx, ny) or not L.is_free(nx, ny):
			continue
		var d := _hypot(nx - tx, ny - ty) * 10.0
		if d < bd:
			bd = d
			best = Vector2i(nx, ny)
	return game.move_actor(a, best.x, best.y) if best != null else false


static func _step_away(game: Game, a: Actor, from: Actor) -> bool:
	var L := game.level
	var best: Variant = null
	var bd := _hypot(a.x - from.x, a.y - from.y)
	for dir in Const.DIRS8:
		var nx := a.x + dir.x
		var ny := a.y + dir.y
		if not adjacent_ok(L, a.x, a.y, nx, ny) or not L.is_free(nx, ny):
			continue
		var d := _hypot(nx - from.x, ny - from.y)
		if d > bd + 0.2:
			bd = d
			best = Vector2i(nx, ny)
	return game.move_actor(a, best.x, best.y) if best != null else false


## Nahkampfangriff eines Gegners gegen den Spieler (mit Trefferwurf).
static func enemy_melee(game: Game, a: Actor, mult: float = 1.0) -> void:
	var p := game.player
	game.events.attack.emit({"attacker": a, "target": p, "kind": "melee"})
	var ch := Combat.hit_chance(a, p)
	if not game.rng.chance(float(ch) / 100.0):
		game.events.miss.emit({"attacker": a, "target": p})
		game.log_text("%s verfehlt dich." % a.name, "miss")
		return
	var r := Combat.roll_damage(game.rng, a, p, {"mult": mult * float(game.diff["enemyDmg"]), "element": a.element})
	game.damage(a, p, r["dmg"], a.element, {"crit": r["crit"]})
	var t: Dictionary = EnemyTable.ENEMIES.get(a.tpl, {})
	if t.has("effect") and p.alive and game.rng.chance(0.45):
		StatusEffects.add_status(game, p, t["effect"][0], int(t["effect"][1]), t["effect"][2])


## Setzt eine Gefahrenzone, die im NÄCHSTEN Zug dieses Gegners auslöst.
static func _telegraph(game: Game, a: Actor, kind: String, tiles: Array, extra: Dictionary = {}) -> void:
	var pd := {"kind": kind, "tiles": tiles}
	pd.merge(extra, true)
	a.pending = pd
	game.events.telegraph.emit({"actor": a, "kind": kind, "tiles": tiles})


static func _resolve_pending(game: Game, a: Actor) -> void:
	var pd: Dictionary = a.pending
	a.pending = null
	var p := game.player
	var L := game.level
	if pd["kind"] == "charge":
		# bewegt sich entlang der Linie bis zum Hindernis; trifft den Spieler, falls er im Weg steht
		var hit := false
		for t: Vector2i in pd["tiles"]:
			if p.x == t.x and p.y == t.y:
				hit = true
				break
			if not L.is_free(t.x, t.y):
				break
			game.move_actor(a, t.x, t.y, true)
		if hit:
			game.events.attack.emit({"attacker": a, "target": p, "kind": "melee"})
			var r := Combat.roll_damage(game.rng, a, p, {"mult": 1.4 * float(game.diff["enemyDmg"]), "canCrit": false})
			game.damage(a, p, r["dmg"], "physisch", {})
			StatusEffects.add_status(game, p, "betaeubt", 1)
		return
	var el: String = pd.get("element", a.element)
	game.events.fx.emit({"name": "shot" if pd["kind"] == "shot" else "blast", "tiles": pd["tiles"], "from": Vector2i(a.x, a.y), "element": el})
	if pd["kind"] == "shot" and not GridOps.has_los(L, a.x, a.y, pd["tiles"][0].x, pd["tiles"][0].y):
		return
	for t: Vector2i in pd["tiles"]:
		if p.x == t.x and p.y == t.y:
			var r := Combat.roll_damage(game.rng, a, p, {"mult": float(pd.get("mult", 1.0)) * float(game.diff["enemyDmg"]), "element": el, "canCrit": false})
			game.damage(a, p, r["dmg"], el, {})
			if pd.has("status") and p.alive:
				var s: Array = pd["status"]
				StatusEffects.add_status(game, p, s[0], int(s[1]), s[2])
			break


static func _summon(game: Game, a: Actor, tpl: String, n: int) -> int:
	var L := game.level
	var made := 0
	var dirs: Array = []
	dirs.append_array(Const.DIRS8)
	dirs.append_array([Vector2i(2, 0), Vector2i(-2, 0), Vector2i(0, 2), Vector2i(0, -2)])
	for dir: Vector2i in game.rng.shuffle(dirs):
		if made >= n:
			break
		var x := a.x + dir.x
		var y := a.y + dir.y
		if not L.is_free(x, y) or (x == game.player.x and y == game.player.y):
			continue
		var m := Entities.make_enemy(tpl, maxi(1, a.level - 1), x, y, game.rng, {"state": "hunt"})
		m.last_known = Vector2i(game.player.x, game.player.y)
		m.summoned = true
		m.summoned_by = a.id
		m.energy = 0.0
		L.add_actor(m)
		made += 1
		game.events.fx.emit({"name": "spawn", "x": x, "y": y})
	if made > 0:
		a.minions += made
	return made


static func _count_minions(game: Game, a: Actor) -> int:
	var n := 0
	for o in game.level.actors:
		if o.summoned and o.alive and o.summoned_by == a.id:
			n += 1
	return n


static func _alert_allies(game: Game, a: Actor) -> void:
	for o in game.level.actors:
		if o == a or o.kind != "enemy" or not o.alive or o.state == "hunt":
			continue
		if Const.dist(o, a) <= 7:
			o.state = "hunt"
			o.last_known = Vector2i(game.player.x, game.player.y)
			o.energy = minf(o.energy, 60.0)


## Hauptentscheidung eines Gegners pro Zug.
static func take_turn(game: Game, a: Actor) -> void:
	var p := game.player
	var L := game.level
	var t: Dictionary = EnemyTable.ENEMIES[a.tpl]
	if a.pending != null:
		_resolve_pending(game, a)
		return
	var d := Const.dist(a, p)
	var sees := d <= int(t["sight"]) and GridOps.has_los(L, a.x, a.y, p.x, p.y)

	if a.state == "sleep":
		if d <= 1 or (d <= 4 and sees and game.rng.chance(0.3)):
			a.state = "hunt"
			a.last_known = Vector2i(p.x, p.y)
			game.events.alert.emit({"actor": a})
			_bark(game, a, true)
		return
	if a.state == "idle":
		if sees:  # Reaktionszeit: erster Zug nur Aufmerksamkeit – das ist die faire Vorwarnung
			a.state = "hunt"
			a.last_known = Vector2i(p.x, p.y)
			a.lost = 0
			game.events.alert.emit({"actor": a})
			_bark(game, a, true)
			if t.get("pack", false):
				_alert_allies(game, a)
			return
		if game.rng.chance(0.25):
			var dir: Vector2i = game.rng.pick(Const.DIRS8)
			var nx := a.x + dir.x
			var ny := a.y + dir.y
			if adjacent_ok(L, a.x, a.y, nx, ny) and L.is_free(nx, ny) and Const.dist(Vector2i(nx, ny), a.home) <= 4:
				game.move_actor(a, nx, ny)
		return
	# hunt
	if sees:
		a.last_known = Vector2i(p.x, p.y)
		a.lost = 0
	else:
		a.lost += 1
	if a.lost > 14:
		a.state = "idle"
		return
	var target: Variant = p if sees else a.last_known
	if target == null:
		a.state = "idle"
		return
	var adjacent := adjacent_ok(L, a.x, a.y, p.x, p.y)
	if a.ai_cd > 0:
		a.ai_cd -= 1

	match t["ai"]:
		"melee":
			if adjacent:
				enemy_melee(game, a)
				if game.rng.chance(0.12):
					_bark(game, a)
			else:
				_step_toward(game, a, target.x, target.y)
		"swarm":
			if adjacent:
				enemy_melee(game, a)
				if game.rng.chance(0.4):
					_step_away(game, a, p)
			elif game.rng.chance(0.3):
				var dir: Vector2i = game.rng.pick(Const.DIRS8)
				if adjacent_ok(L, a.x, a.y, a.x + dir.x, a.y + dir.y) and L.is_free(a.x + dir.x, a.y + dir.y):
					game.move_actor(a, a.x + dir.x, a.y + dir.y)
			else:
				_step_toward(game, a, target.x, target.y)
		"ranged":
			if sees and d <= a.range:
				if d <= 2 and game.rng.chance(0.6) and _step_away(game, a, p):
					return
				_telegraph(game, a, "shot", [Vector2i(p.x, p.y)], {"mult": 1})
				if game.rng.chance(0.35):
					_bark(game, a)
			elif adjacent:
				enemy_melee(game, a, 0.7)
			else:
				_step_toward(game, a, target.x, target.y, false)
		"charger":
			if adjacent:
				enemy_melee(game, a)
				return
			var dx := p.x - a.x
			var dy := p.y - a.y
			var ax := absi(dx)
			var ay := absi(dy)
			var aligned := sees and (dx == 0 or dy == 0 or ax == ay) and maxi(ax, ay) >= 2 and maxi(ax, ay) <= 6
			if aligned and a.ai_cd <= 0:
				var tiles := _line_tiles(L, a, dx, dy, maxi(ax, ay))
				if not tiles.is_empty():
					_telegraph(game, a, "charge", tiles)
					a.ai_cd = 3
					_bark(game, a)
					return
			_step_toward(game, a, target.x, target.y)
		"caster":
			if sees and d <= a.range:
				if _count_minions(game, a) < 2 and a.ai_cd <= 0 and game.rng.chance(0.3):
					_summon(game, a, "mini_drohne", 1)
					a.ai_cd = 6
					_bark(game, a, true)
					return
				_telegraph(game, a, "blast", _block3(p), {"element": "elektro", "mult": 1})
				_bark(game, a)
			else:
				_step_toward(game, a, target.x, target.y, false)
		"boss":
			_boss_turn(game, a, t, p, sees, d, adjacent, target)
		_:
			if adjacent:
				enemy_melee(game, a)
			else:
				_step_toward(game, a, target.x, target.y)


## Felder entlang einer Linie vom Gegner zum Spieler (bis zum ersten nicht begehbaren Feld).
static func _line_tiles(L: Level, a: Actor, dx: int, dy: int, steps: int) -> Array:
	var sx := JsMath.sign_i(dx)
	var sy := JsMath.sign_i(dy)
	var tiles: Array = []
	var x := a.x
	var y := a.y
	for i in steps + 1:
		x += sx
		y += sy
		if not L.is_walkable(x, y):
			break
		tiles.append(Vector2i(x, y))
	return tiles


## 3×3-Block um den Spieler (dx außen, dy innen – Reihenfolge wie in JS).
static func _block3(p: Actor) -> Array:
	var tiles: Array = []
	for dx in range(-1, 2):
		for dy in range(-1, 2):
			tiles.append(Vector2i(p.x + dx, p.y + dy))
	return tiles


static func _ring_tiles(a: Actor, r: int) -> Array:
	var out: Array = []
	for dx in range(-r, r + 1):
		for dy in range(-r, r + 1):
			if dx != 0 or dy != 0:
				out.append(Vector2i(a.x + dx, a.y + dy))
	return out


static func _boss_turn(game: Game, a: Actor, t: Dictionary, p: Player, sees: bool, d: int, adjacent: bool, target: Variant) -> void:
	var L := game.level
	var hp_pct := float(a.hp) / float(a.max_hp)
	if hp_pct < 0.5 and not a.enraged:
		a.enraged = true
		a.speed += 15
		game.log_text("%s läuft heiß! (schneller)" % a.name, "boss")
		game.events.bark.emit({"actor": a, "text": "Jetzt reicht's!" if t["boss"] == "mama" else "Überstunden!"})
		game.events.fx.emit({"name": "roar", "x": a.x, "y": a.y})
	for k in a.cd.keys():
		if a.cd[k] > 0:
			a.cd[k] -= 1
	match t["boss"]:
		"abriss":
			if d <= 2 and _ready(a, "slam"):
				_telegraph(game, a, "slam", _ring_tiles(a, 2), {"mult": 1.1})
				_use(a, "slam", 4)
				_bark(game, a)
				return
			var dx := p.x - a.x
			var dy := p.y - a.y
			var ax := absi(dx)
			var ay := absi(dy)
			var aligned := sees and (dx == 0 or dy == 0 or ax == ay) and maxi(ax, ay) >= 3 and maxi(ax, ay) <= 7
			if aligned and _ready(a, "charge"):
				var tiles := _line_tiles(L, a, dx, dy, maxi(ax, ay))
				if not tiles.is_empty():
					_telegraph(game, a, "charge", tiles)
					_use(a, "charge", 5)
					_bark(game, a)
					return
			if a.enraged and _ready(a, "summon") and _count_minions(game, a) < 2:
				_summon(game, a, "mini_drohne", 2)
				_use(a, "summon", 8)
				return
			if adjacent:
				enemy_melee(game, a)
			else:
				_step_toward(game, a, target.x, target.y)
		"werk":
			if _ready(a, "summon") and _count_minions(game, a) < (4 if a.enraged else 2) and sees:
				_summon(game, a, "mini_drohne", 2 if a.enraged else 1)
				_use(a, "summon", 7)
				_bark(game, a, true)
				return
			if sees and d >= 2 and d <= 7 and _ready(a, "wrench"):
				_telegraph(game, a, "blast", _block3(p), {"element": "physisch", "mult": 1.15})
				_use(a, "wrench", 3)
				_bark(game, a)
				return
			if d <= 2 and _ready(a, "slam"):
				_telegraph(game, a, "slam", _ring_tiles(a, 2), {"mult": 1})
				_use(a, "slam", 5)
				return
			if adjacent:
				enemy_melee(game, a)
			else:
				_step_toward(game, a, target.x, target.y)
		"mama":
			if sees and _ready(a, "beam"):
				# „Hausarrest-Strahl": drei Felder um den Spieler + Spielerfeld
				var tiles: Array = [Vector2i(p.x, p.y)]
				for i in (6 if a.enraged else 3):
					var rx := p.x + game.rng.int_in(-2, 2)
					var ry := p.y + game.rng.int_in(-2, 2)
					tiles.append(Vector2i(rx, ry))
				for t2: Vector2i in tiles.duplicate():
					for k in 4:
						tiles.append(Vector2i(t2.x + Const.DIRS8[k].x, t2.y + Const.DIRS8[k].y))
				_telegraph(game, a, "blast", tiles, {"element": "elektro", "mult": 1.1, "status": ["betaeubt", 1, 1]})
				_use(a, "beam", 3)
				_bark(game, a)
				return
			if _ready(a, "summon") and _count_minions(game, a) < (4 if a.enraged else 2):
				_summon(game, a, "mini_drohne", 2)
				_use(a, "summon", 7)
				_bark(game, a, true)
				return
			if d <= 2 and _ready(a, "slam"):
				_telegraph(game, a, "slam", _ring_tiles(a, 2), {"element": "elektro", "mult": 1.2})
				_use(a, "slam", 4)
				return
			if adjacent:
				enemy_melee(game, a)
			elif d > 3:
				_step_toward(game, a, target.x, target.y)


static func _ready(a: Actor, k: String) -> bool:
	return not (a.cd.get(k, 0) > 0)


static func _use(a: Actor, k: String, n: int) -> void:
	a.cd[k] = n
