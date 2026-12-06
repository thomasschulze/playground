extends TestCase
## Port von tools/smoke.mjs: alle Dungeon-Ebenen erzeugen, Zufallslauf mit allen Befehlen, Speichern und Laden.
## Der Zufall kommt aus einem geseedeten Rng (JS: Math.random), damit Fehlschläge reproduzierbar sind.

const ClassTable = preload("res://scripts/data/classes.gd")
const SkillTable = preload("res://scripts/data/skills.gd")
const DungeonTable = preload("res://scripts/data/dungeons.gd")


func _self_skills(g: Game) -> Array:
	var out: Array = []
	for id: String in ClassTable.CLASSES[g.player.class_id]["skills"]:
		if SkillTable.SKILLS[id]["target"] == "self":
			out.append(id)
	return out


func _nearest_enemy(g: Game) -> Actor:
	var best: Actor = null
	var bd := 0.0
	for a in g.level.actors:
		if a.kind == "enemy" and a.alive:
			var d := sqrt(float((a.x - g.player.x) * (a.x - g.player.x) + (a.y - g.player.y) * (a.y - g.player.y)))
			if best == null or d < bd:
				best = a
				bd = d
	return best


func _smoke(cls: String) -> void:
	var g := Game.new()
	var events := {"n": 0}
	g.events.log.connect(func(_e: Dictionary) -> void: events["n"] += 1)
	g.new_game({"classId": cls, "name": "Test", "difficulty": "normal", "seed": 1234})
	check_equal(g.mode, "play", "%s: Spiel läuft" % cls)
	check(g.player.max_hp > 0 and g.player.dmg[1] > 0, "%s: Werte berechnet" % cls)
	g.player.level = 12
	g.player.hp = 400
	g.player.max_hp = 400
	for d: String in DungeonTable.DUNGEONS:
		for f in int(DungeonTable.DUNGEONS[d]["floors"]):
			var L := g.get_level("%s:%d" % [d, f])
			var enemies := 0
			for a in L.actors:
				if a.kind == "enemy":
					enemies += 1
			check(enemies > 0, "%s:%d hat Gegner" % [d, f])
			check(L.props.size() > 0 and L.lights.size() > 0, "%s:%d hat Props und Licht" % [d, f])
			check(L.stairs.size() > 0, "%s:%d hat Treppen" % [d, f])
	# Zufallslauf
	var r := Rng.new(99)
	g.enter_level("ruinen:0", "stairs", "lager")
	var skills := _self_skills(g)
	for i in 1500:
		if g.mode != "play":
			break
		var x := r.next()
		if x < 0.1:
			g.explore_step()
		elif x < 0.5:
			var e := _nearest_enemy(g)
			if e != null:
				if not g.attack(e):
					g.start_travel(e.x, e.y)
			else:
				g.explore_step()
		elif x < 0.7:
			if not skills.is_empty():
				g.use_skill(skills[int(floor(r.next() * float(skills.size())))], null)
		else:
			g.step(int(floor(r.next() * 3.0)) - 1, int(floor(r.next() * 3.0)) - 1)
		if g.player.hp < 100:
			g.player.hp = g.player.max_hp
	check(g.turn > 100, "%s: Zufallslauf hat Züge gemacht (%d)" % [cls, g.turn])
	check(events["n"] > 50, "%s: Protokoll wurde befüllt" % cls)
	# Speichern und Laden
	var code := SaveCodec.encode(SaveCodec.serialize(g))
	var g2 := Game.new()
	check_equal(SaveCodec.load_into(g2, SaveCodec.decode(code)), "", "%s: Spielstand lädt" % cls)
	check_equal(g2.level.id, g.level.id, "%s: gleiche Ebene nach dem Laden" % cls)
	# Die LP-Obergrenze wird beim Laden (wie in JS) aus Werten und Ausrüstung neu berechnet, der Cheat-Wert 400 bleibt nicht erhalten.
	check_equal(g2.player.gold, g.player.gold, "%s: gleiches Gold nach dem Laden" % cls)
	check_equal(g2.turn, g.turn, "%s: gleiche Zugzahl nach dem Laden" % cls)
	check_equal(g2.player.inventory.size(), g.player.inventory.size(), "%s: gleiches Inventar nach dem Laden" % cls)
	print("    %s: Züge %d, Kills %d, Stufe %d, Inventar %d, Gold %d, Code %d Zeichen" % [cls, g.turn, g.stats["kills"], g.player.level, g.player.inventory.size(), g.player.gold, code.length()])


func test_smoke_brecher() -> void:
	_smoke("brecher")


func test_smoke_spaeher() -> void:
	_smoke("spaeher")


func test_smoke_hacker() -> void:
	_smoke("hacker")
