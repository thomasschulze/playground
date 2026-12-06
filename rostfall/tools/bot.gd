extends SceneTree
## Einfacher Spielbot (Port von tools/bot.mjs): erkundet einen Dungeon, kämpft, heilt und steigt Treppen hinab.
## Aufruf: godot --headless --path godot -s tools/bot.gd -- [klasse] [dungeon] [max_züge] [seed]
##   z. B.  -- brecher ruinen 4000 42
## Ausgabe: eine Schlusszeile "klasse dungeon turn … lvl … hp … kills … deaths … floor … xp … gold …".

const ClassTable = preload("res://scripts/data/classes.gd")
const SkillTable = preload("res://scripts/data/skills.gd")

const STEP_ORDER: Array[Vector2i] = [Vector2i(1, 0), Vector2i(-1, 0), Vector2i(0, 1), Vector2i(0, -1), Vector2i(1, 1), Vector2i(-1, -1), Vector2i(1, -1), Vector2i(-1, 1)]


func _initialize() -> void:
	var args := OS.get_cmdline_user_args()
	var cls: String = args[0] if args.size() > 0 else "brecher"
	var dungeon: String = args[1] if args.size() > 1 else "ruinen"
	var max_turns := int(args[2]) if args.size() > 2 else 4000
	var seed_value := int(args[3]) if args.size() > 3 else 42
	print(run(cls, dungeon, max_turns, seed_value, true)["line"])
	quit()


## Spielt die Partie und liefert {line, game, deaths, floor, victory}. Vom Test `test_bot` ohne Konsolenausgabe aufrufbar.

static func run(cls: String, dungeon: String, max_turns: int, seed_value: int, verbose: bool = false) -> Dictionary:
	var g := Game.new()
	g.new_game({"classId": cls, "name": "Bot", "seed": seed_value})
	g.enter_level("%s:0" % dungeon, "stairs", "lager")
	var st := new_state()
	for i in max_turns:
		if verbose and i < 6:
			print("iter ", i, " ", g.mode, " ", g.turn, " ", g.player.x, " ", g.player.y)
		var r := play_turn(g, dungeon, st)
		if verbose and r == PLAY_VICTORY:
			print("VICTORY at turn ", g.turn)
		if verbose and r == PLAY_CLEARED:
			print("cleared ", g.level.id)
		if r != PLAY_CONTINUE:
			break
	var pl := g.player
	var line := "%s %s turn %d lvl %d hp %d/%d kills %d deaths %d floor %s xp %d gold %d" % [cls, dungeon, g.turn, pl.level, pl.hp, pl.max_hp, g.stats["kills"], st["deaths"], g.level.id, pl.xp, pl.gold]
	return {"line": line, "game": g, "deaths": st["deaths"], "floor": st["floor_no"], "victory": st["victory"]}


const PLAY_CONTINUE := 0
const PLAY_VICTORY := 1
const PLAY_CLEARED := 2


## `shop`: Der Bot rüstet Beute aus und besucht nach einem Tod das Lager (Einkauf, Schmied, Heilmittel; siehe BotGear).
static func new_state(shop: bool = false) -> Dictionary:
	return {"floor_no": 0, "deaths": 0, "victory": false, "shop": shop, "calls": 0}


## Ein Entscheidungsschritt des Bots (genau ein Spielbefehl). `st` stammt aus `new_state()`. Liefert PLAY_CONTINUE, PLAY_VICTORY
## oder PLAY_CLEARED. Auch von Szenen-Tests nutzbar, die dasselbe Spiel in der echten Darstellung steuern.
static func play_turn(g: Game, dungeon: String, st: Dictionary) -> int:
	var turn_before := g.turn
	var result := _decide(g, dungeon, st)
	# Kam kein Zug zustande (z. B. Diagonalangriff um eine Ecke ist gesperrt, beide Seiten stehen sich gegenüber), verstreicht ein Zug,
	# damit die Gegner handeln können. Ohne das hing der Bot endlos in derselben Stellung (Brecher, Ruinen Ebene 2).
	if result == PLAY_CONTINUE and g.turn == turn_before and g.mode == "play":
		g.wait()
	return result


static func _decide(g: Game, dungeon: String, st: Dictionary) -> int:
	if g.mode == "dead":
		st["deaths"] += 1
		g.respawn()
		if st["shop"]:
			BotGear.town_visit(g)
		g.enter_level("%s:0" % dungeon, "stairs", "lager")
		st["floor_no"] = 0
		return PLAY_CONTINUE
	if g.mode == "victory":
		st["victory"] = true
		return PLAY_VICTORY
	var p := g.player
	var L := g.level
	st["calls"] += 1
	if st["shop"] and st["calls"] % 40 == 0 and g.hostiles_visible().is_empty() and BotGear.equip_best(g):
		return PLAY_CONTINUE
	if float(p.hp) < float(p.max_hp) * 0.4 and g.quick_heal():
		return PLAY_CONTINUE
	# Gefahrenfelder meiden
	var danger := {}
	for a in L.actors:
		if a.pending != null:
			for t: Vector2i in a.pending["tiles"]:
				danger[t] = true
	# Ausweichen nur, wenn es nötig ist: Wer bei jeder Ankündigung wegtritt, kommt gegen mehrere Schützen nie zum Zug und tänzelt ewig
	# (Hänger in Ruinen Ebene 1). Bei gutem Zustand wird der angekündigte Schaden in Kauf genommen und zurückgeschlagen.
	if danger.has(Vector2i(p.x, p.y)) and float(p.hp) < float(p.max_hp) * 0.35:
		var opts: Array[Vector2i] = []
		for d in STEP_ORDER:
			if g.can_step(p, d.x, d.y) and L.is_free(p.x + d.x, p.y + d.y) and not danger.has(Vector2i(p.x + d.x, p.y + d.y)):
				opts.append(d)
		if not opts.is_empty():
			g.step(opts[0].x, opts[0].y)
			return PLAY_CONTINUE
	var enemies: Array[Actor] = []
	for a in L.actors:
		if a.kind == "enemy" and a.alive:
			enemies.append(a)
	var pass_fn := func(x: int, y: int) -> bool: return L.is_walkable(x, y) and L.actor_at(x, y) == null
	var target: Actor = null
	var target_d := 0
	for e in enemies:
		var dd := Const.dist(e, p)
		if target == null or dd < target_d:
			target = e
			target_d = dd
	# Nur Gegner angehen, die der Held sieht (oder wenn irgendein Gegner wach in Sicht ist). Früher reichte "Abstand ≤ 9": Ein ruhender
	# Gegner hinter einer Wand zog den Bot dann ewig hin und her, ohne dass er ihn je erreichte (Hänger in Ruinen Ebene 0).
	if target != null and (L.is_visible_at(target.x, target.y) or not g.hostiles_visible(true).is_empty()):
		var used := false
		var skills: Array = ClassTable.CLASSES[p.class_id]["skills"].duplicate()
		skills.reverse()
		for id: String in skills:
			if not Skillbook.can_use_skill(g, id)["ok"]:
				continue
			var def: Dictionary = SkillTable.SKILLS[id]
			var vt := Skillbook.valid_targets(g, id)
			if def["target"] == "self":
				if id == "schutzfeld" or id == "adrenalinschub":
					if float(p.hp) < float(p.max_hp) * 0.7:
						used = g.use_skill(id, null)
				elif id == "emp_puls" or id == "wirbelhieb":
					used = not vt.is_empty() and g.use_skill(id, null)
			elif def["target"] == "enemy":
				if vt.has(Vector2i(target.x, target.y)):
					used = g.use_skill(id, Vector2i(target.x, target.y))
			elif def["target"] == "tile" and (id == "sperrfeuer" or id == "ueberlastung"):
				if vt.has(Vector2i(target.x, target.y)):
					used = g.use_skill(id, Vector2i(target.x, target.y))
			if used:
				break
		if used:
			return PLAY_CONTINUE
		if g.can_attack(target):
			g.attack(target)
			return PLAY_CONTINUE
		# Steht der Gegner diagonal hinter einer Ecke (Angriff gesperrt), auf ein Nachbarfeld mit freier Linie ausweichen, statt hin und her zu
		# pendeln (Hänger bei Schützen, Brecher Ruinen Ebene 1).
		if target_d <= 2 and p.range <= 1:
			var side_goal: Variant = null
			var side_len := 9999
			for d in [Vector2i(1, 0), Vector2i(-1, 0), Vector2i(0, 1), Vector2i(0, -1)]:
				var sx: int = target.x + d.x
				var sy: int = target.y + d.y
				if not L.is_free(sx, sy) and not (sx == p.x and sy == p.y):
					continue
				var sp: Variant = GridOps.find_path(L, p.x, p.y, sx, sy, pass_fn, 200)
				if sp != null and sp.size() < side_len:
					side_len = sp.size()
					side_goal = sp
			if side_goal != null and not side_goal.is_empty():
				g.step(side_goal[0].x - p.x, side_goal[0].y - p.y)
				return PLAY_CONTINUE
		var path: Variant = GridOps.find_path(L, p.x, p.y, target.x, target.y, pass_fn, 3000, true)
		if path != null and not path.is_empty():
			if p.range > 1 and target_d <= p.range and target_d > 1:
				if not g.attack(target):
					g.step(path[0].x - p.x, path[0].y - p.y)
			else:
				g.step(path[0].x - p.x, path[0].y - p.y)
			return PLAY_CONTINUE
	var r := g.explore_step()
	if r == "done" or r == "stop":
		# Treppe suchen
		var want := "%s:%d" % [dungeon, st["floor_no"] + 1]
		var st_key := ""
		for k: String in L.stairs:
			if L.stairs[k]["to"] == want:
				st_key = k
				break
		if st_key != "":
			var parts := st_key.split(",")
			var sx := int(parts[0])
			var sy := int(parts[1])
			var path: Variant = GridOps.find_path(L, p.x, p.y, sx, sy, pass_fn, 8000)
			if path != null and not path.is_empty():
				g.step(path[0].x - p.x, path[0].y - p.y)
				return PLAY_CONTINUE
			else:
				g.interact()
				if L.id != g.level.id:
					st["floor_no"] += 1
		if st_key != "" and p.x == int(st_key.split(",")[0]) and p.y == int(st_key.split(",")[1]):
			g.use_stairs(L.stairs[st_key])
			st["floor_no"] += 1
		elif st_key == "" and r == "done":
			var boss_alive: Actor = null
			for e in enemies:
				if e.boss:
					boss_alive = e
					break
			if boss_alive != null:
				var path: Variant = GridOps.find_path(L, p.x, p.y, boss_alive.x, boss_alive.y, pass_fn, 8000, true)
				if path != null and not path.is_empty():
					g.step(path[0].x - p.x, path[0].y - p.y)
			else:
				return PLAY_CLEARED
		elif r == "stop":
			g.wait()
	return PLAY_CONTINUE
