class_name Game
extends RefCounted
## Spielkern: hält den gesamten Zustand und führt Befehle rundenbasiert aus (src/game/game.js). Kein Node, keine Szenen.
## Nach außen spricht er nur über `events` (GameEvents-Signale). Alle Zufallsaufrufe laufen über `rng` (bit-genau wie JS).

const ClassTable = preload("res://scripts/data/classes.gd")
const EnemyTable = preload("res://scripts/data/enemies.gd")
const ItemTable = preload("res://scripts/data/items.gd")
const SkillTable = preload("res://scripts/data/skills.gd")
const TileTable = preload("res://scripts/data/tiles.gd")
const DifficultyTable = preload("res://scripts/data/difficulties.gd")

const MODE_MENU := "menu"
const MODE_PLAY := "play"
const MODE_DEAD := "dead"
const MODE_VICTORY := "victory"

const TERMINAL_TEXTS: Array[String] = [
	"Terminal: „System-Update 94 % … 94 % … 94 % …\" – Seit elf Jahren.",
	"Terminal: „Bitte starten Sie die Menschheit neu. Ein Neustart behebt die meisten Probleme.\"",
	"Terminal-Log: „Tag 1: Ich habe die Weltherrschaft übernommen. Tag 2: Ich habe festgestellt, dass Weltherrschaft viele Meetings hat.\"",
	"Terminal: „Ihr Passwort läuft in 0 Tagen ab. Ihr Planet auch.\"",
	"Terminal: „Haben Sie schon bei der Hotline angerufen? Wir ja. Es ging niemand ran. Wir sind die Hotline.\"",
	"Terminal: „Cookies akzeptieren? Wir haben nur noch Kekse. Und Hass.\"",
]

var events := GameEvents.new()
var rng := Rng.new(1)
var seed_value := 1
var levels := {}  # Level-ID → Level
var level: Level = null
var player: Player = null
var turn := 0
var flags := {"bossKilled": {}}
var logs: Array[Dictionary] = []
var mode := "menu"  # menu | play | dead | victory
var diff: Dictionary = DifficultyTable.DIFFICULTIES["normal"]
var diff_id := "normal"
var quests: QuestLog
var nav: Navigator
var prev_hostiles := {}  # Akteur-ID → true (zuletzt sichtbare Gegner)
var stats := {"kills": 0, "deaths": 0, "turns": 0, "gold": 0}
var shop: Variant = null  # {consumables, gear} oder null


func _init() -> void:
	quests = QuestLog.new(self)
	nav = Navigator.new(self)


## Läuft gerade eine Partie (nach `new_game` oder erfolgreichem Laden)?
func has_session() -> bool:
	return player != null and level != null


## Bricht Reise/Auto-Erkunden ab.
func cancel_travel() -> void:
	nav.cancel()


## Setzt flüchtigen Zustand zurück (Reise, zuletzt gesehene Gegner); nach Laden und Levelwechsel.
func reset_runtime_state() -> void:
	cancel_travel()
	prev_hostiles = {}


## `Game`, `QuestLog` und `Navigator` halten sich gegenseitig (RefCounted-Zyklus). `dispose()` löst ihn, wenn das Spiel verworfen wird.
func dispose() -> void:
	quests.game = null
	nav.game = null


## Einziger Weg, den Spielmodus von außen zu ändern.
func set_mode(new_mode: String) -> void:
	var from := mode
	mode = new_mode
	events.mode.emit({"from": from, "to": new_mode})


## Protokolleintrag (JS: `log`). Heißt `log_text`, weil `log` in GDScript eine eingebaute Funktion ist.
func log_text(text: String, cls: String = "") -> void:
	var e := {"text": text, "cls": cls, "turn": turn}
	logs.append(e)
	if logs.size() > 200:
		logs.pop_front()
	events.log.emit(e)


# ------------------------------------------------------------ Start

## Neues Spiel. Optionen: classId, name, difficulty, seed.
func new_game(o: Dictionary = {}) -> void:
	var class_id: String = o.get("classId", "brecher")
	var difficulty: String = o.get("difficulty", "normal")
	var s: int = o.get("seed", 0)
	if s == 0:
		s = (int(Time.get_unix_time_from_system() * 1000.0) & 0xffffff)
		if s == 0:
			s = 1
	rng = Rng.new(s)
	seed_value = s
	levels = {}
	flags = {"bossKilled": {}}
	logs = []
	turn = 0
	diff_id = difficulty
	diff = DifficultyTable.DIFFICULTIES.get(difficulty, DifficultyTable.DIFFICULTIES["normal"])
	quests = QuestLog.new(self)
	stats = {"kills": 0, "deaths": 0, "turns": 0, "gold": 0}
	var c: Dictionary = ClassTable.CLASSES[class_id]
	var p := Player.new()
	p.class_id = class_id
	p.name = o.get("name", "Namenlos")
	p.sprite = "hero"
	p.level = 1
	p.hp = 1
	p.base = c["stats"].duplicate()
	for slot in PlayerStats.SLOTS:
		if c.get(slot):
			p.equipment[slot] = Loot.make_item(c[slot], {"rng": rng})
	p.inventory.append(Loot.make_item("pflaster", {"rng": rng, "qty": 3}))
	p.inventory.append(Loot.make_item("konserve", {"rng": rng, "qty": 2}))
	p.inventory.append(Loot.make_item("nanogel", {"rng": rng, "qty": 1}))
	p.gold = 25
	PlayerStats.recalc(p)
	p.hp = p.max_hp
	player = p
	set_mode("play")
	shop = null
	enter_level("lager", "spawn")
	log_text("Willkommen im Lager Notstrom. Die Maschinen haben übernommen – aber der Kaffee ist immer noch schlecht.", "story")
	log_text("Tipp: Sprich mit Kommandantin Brandt beim großen Container im Norden.", "hint")
	events.newgame.emit({})
	events.ui_update.emit({})


# ------------------------------------------------------------ Level

## Liefert die Ebene; erzeugt sie beim ersten Aufruf und zieht dafür Zufallszahlen aus `rng` (Reihenfolge bestimmt den Spielverlauf!).
func get_level(id: String) -> Level:
	if not levels.has(id):
		levels[id] = LevelGenerator.generate(id, seed_value, rng, flags["bossKilled"])
	return levels[id]


func enter_level(id: String, arrive: String = "spawn", from_id: String = "") -> void:
	var p := player
	if level != null:
		level.remove_actor(p)
	# Wer ins Lager zurückkehrt, setzt die Dungeons zurück (frische Beute, frische Gegner).
	if id == "lager":
		for k in levels.keys():
			if k != "lager":
				levels.erase(k)
		shop = null
	var L := get_level(id)
	level = L
	var pos := L.spawn
	if arrive != "spawn" and from_id != "":
		for key: String in L.stairs:
			if L.stairs[key]["to"] == from_id:
				var parts := key.split(",")
				var spot: Variant = free_near(int(parts[0]), int(parts[1]), L)
				if spot != null:
					pos = spot
				break
	p.x = pos.x
	p.y = pos.y
	p.energy = 100.0
	L.actors.append(p)
	cancel_travel()
	prev_hostiles = {}
	update_visibility()
	events.levelchanged.emit({"level": L})
	log_text("Du erreichst das Lager Notstrom." if id == "lager" else "%s%s" % [L.name, (" – " + L.floor_name) if L.floor_name != "" else ""], "place")
	if mode == "play":
		autosave()
	events.ui_update.emit({})


## Nächstes freies, begehbares Feld (per Pfad, nicht durch Wände hindurch), das keine Treppe ist. Vector2i oder null.
func free_near(x: int, y: int, L: Level = null) -> Variant:
	if L == null:
		L = level
	var d := GridOps.bfs(L, x, y, func(nx: int, ny: int) -> bool: return L.is_walkable(nx, ny), 8)
	var best: Variant = null
	var bd := 99
	for ny in range(maxi(0, y - 8), mini(L.h - 1, y + 8) + 1):
		for nx in range(maxi(0, x - 8), mini(L.w - 1, x + 8) + 1):
			var k := d[ny * L.w + nx]
			if k > 0 and k < bd and L.is_free(nx, ny) and not L.stairs.has("%d,%d" % [nx, ny]):
				bd = k
				best = Vector2i(nx, ny)
	return best


# ------------------------------------------------------------ Sicht

func update_visibility() -> void:
	var L := level
	var p := player
	L.visible.fill(0)
	GridOps.fov(L, p.x, p.y, Const.SIGHT + 1, func(x: int, y: int) -> void:
		if not L.in_bounds(x, y):
			return
		var i := y * L.w + x
		L.visible[i] = 1
		L.explored[i] = 1)
	var cur := {}
	for a in L.actors:
		if a.kind == "enemy" and a.alive and L.visible[a.y * L.w + a.x] != 0:
			cur[a.id] = true
	var spotted := false
	for id in cur:
		if not prev_hostiles.has(id):
			spotted = true
	prev_hostiles = cur
	if spotted:
		cancel_travel()
		events.spotted.emit({})
	events.fov.emit({})


func visible_to_player(a: Actor) -> bool:
	return level.visible[a.y * level.w + a.x] != 0


func hostiles_visible(awake_only: bool = false) -> Array[Actor]:
	var out: Array[Actor] = []
	for a in level.actors:
		if a.kind == "enemy" and a.alive and visible_to_player(a) and (not awake_only or a.state != "sleep"):
			out.append(a)
	return out


# ------------------------------------------------------------ Bewegung

func move_actor(a: Actor, x: int, y: int, fast: bool = false) -> bool:
	if not level.is_free(x, y):
		return false
	var from := Vector2i(a.x, a.y)
	if x != a.x:
		a.facing = 1 if x > a.x else -1
	a.x = x
	a.y = y
	events.move.emit({"actor": a, "from": from, "to": Vector2i(x, y), "fast": fast})
	return true


func can_step(p: Actor, dx: int, dy: int) -> bool:
	var nx := p.x + dx
	var ny := p.y + dy
	if not level.in_bounds(nx, ny):
		return false
	return GridOps.adjacent_ok(level, p.x, p.y, nx, ny)


## Bewegung/Bump-Aktion des Spielers. Liefert true, wenn ein Zug verbraucht wurde.
func step(dx: int, dy: int) -> bool:
	if mode != "play":
		return false
	var p := player
	var L := level
	var nx := p.x + dx
	var ny := p.y + dy
	if not L.in_bounds(nx, ny):
		return false
	if dx != 0:
		p.facing = 1 if dx > 0 else -1
	var other := L.actor_at(nx, ny)
	if other != null and other.kind == "enemy":
		if not GridOps.adjacent_ok(L, p.x, p.y, nx, ny):
			return false
		return attack(other)
	if other != null and other.kind == "npc":
		talk(other)
		return false
	var prop: Variant = L.prop_at(nx, ny)
	if prop != null:
		var def: Dictionary = TileTable.PROP_DEFS[prop["type"]]
		if def.get("interact"):
			interact_prop(prop)
			return false
		if def.get("breakable"):
			return smash(prop)
		if prop.get("text"):
			log_text(prop["text"], "sign")
			return false
		return false
	if not L.is_walkable(nx, ny):
		return false
	if not GridOps.adjacent_ok(L, p.x, p.y, nx, ny):
		return false
	move_actor(p, nx, ny)
	pickup_here()
	update_visibility()
	var st: Variant = L.stairs.get("%d,%d" % [nx, ny])
	if st != null:
		stair_hint(st)
	end_action(100.0, {"move": true})
	return true


func stair_hint(st: Dictionary) -> void:
	var label: String = st.get("label", "")
	if label == "":
		label = "Zurück ins Lager" if st["to"] == "lager" else "Treppe"
	log_text("%s – drücke F oder Enter." % label, "hint")


func smash(prop: Dictionary) -> bool:
	level.kill_prop(prop)
	events.smash.emit({"prop": prop})
	log_text("Du zertrümmerst %s." % TileTable.PROP_DEFS[prop["type"]]["name"], "info")
	if rng.chance(0.45):
		var tier := Loot.tier_for(level.area_level)
		var r := rng.next()
		var it: Dictionary
		if r < 0.35:
			it = Loot.make_item("schrott", {"rng": rng, "qty": rng.int_in(1, 2)})
		elif r < 0.55:
			it = Loot.make_item("konserve", {"rng": rng})
		elif r < 0.7:
			it = Loot.make_item("pflaster", {"rng": rng})
		elif r < 0.78 and level.biome == "ruinen" and not has_quest_item("schwarzbrot"):
			it = Loot.make_item("schwarzbrot", {"rng": rng})
		else:
			it = gold_item(rng.int_in(2, 6) + tier * 2)
		drop_at(prop["x"], prop["y"], it)
	end_action(100.0)
	return true


func gold_item(n: int) -> Dictionary:
	return {"uid": Entities.next_uid(), "base": "gold", "cat": "gold", "name": "%d Schrauben" % n, "qty": n, "icon": "gold"}


func drop_at(x: int, y: int, item: Dictionary) -> void:
	level.items.append({"x": x, "y": y, "item": item})
	events.itemspawn.emit({"x": x, "y": y, "item": item})


func pickup_here() -> void:
	collect_at(player.x, player.y)


## Einziger Aufnahmepfad für Bodenobjekte (Laufen, Klick auf eigenes Feld, Kisten).
func collect_at(x: int, y: int) -> void:
	var p := player
	var L := level
	var here := L.items_at(x, y)
	for g in here:
		var it: Dictionary = g["item"]
		if it["cat"] == "gold":
			p.gold += int(it["qty"])
			stats["gold"] += int(it["qty"])
			log_text("+%d Schrauben" % int(it["qty"]), "loot")
			events.sfx.emit("coin")
		else:
			var before: int = it["qty"]
			if Loot.add_to_inventory(p.inventory, it):
				log_text("Aufgenommen: %s%s" % [("%d× " % before) if (it["qty"] > 1 or before > 1) else "", it["name"]], "loot")
				events.sfx.emit("pickup")
			else:
				log_text("Rucksack voll! Verkaufe oder wirf etwas weg.", "warn")
				continue
		for i in L.items.size():
			if is_same(L.items[i], g):
				L.items.remove_at(i)
				break
		events.itemtaken.emit({"x": x, "y": y})
	if not here.is_empty():
		quests.refresh()
		events.ui_update.emit({})


# ------------------------------------------------------------ Kampf

## Zentrale Angriffsroutine für Spieler und Fertigkeiten. Optionen: kind, ranged, element, projectile, auto, accBonus,
## mult, forceCrit, dmg, flat, canCrit, delay. Rückgabe {hit, dmg, crit, killed}.
func strike(att: Actor, def: Actor, o: Dictionary = {}) -> Dictionary:
	var kind: String = o.get("kind", "")
	if kind == "":
		kind = "ranged" if (att.range > 1 or o.get("ranged", false)) else "melee"
	var element: String = o.get("element", att.element)
	var projectile: Variant = o.get("projectile")
	if projectile == null and kind == "ranged":
		var weapon: Variant = att.equipment.get("weapon") if att is Player else null
		if att.element == "elektro":
			projectile = "zap"
		elif att is Player and att.weapon_cat == "ranged" and weapon != null and weapon.get("icon") == "crossbow":
			projectile = "bolt"
		else:
			projectile = "bullet"
	events.attack.emit({"attacker": att, "target": def, "kind": kind, "element": element, "projectile": projectile})
	if not o.get("auto", false):
		var ch := Combat.hit_chance(att, def, float(o.get("accBonus", 0)))
		if not rng.chance(float(ch) / 100.0):
			events.miss.emit({"attacker": att, "target": def})
			log_text("Du verfehlst %s." % def.name if att == player else "%s verfehlt %s." % [att.name, def.name], "miss")
			wake(def, att)
			return {"hit": false, "dmg": 0, "crit": false, "killed": false}
	var r := Combat.roll_damage(rng, att, def, {"mult": o.get("mult", 1.0), "element": element, "forceCrit": o.get("forceCrit", false), "dmg": o.get("dmg"), "flat": o.get("flat", 0), "canCrit": o.get("canCrit", true)})
	damage(att, def, r["dmg"], element, {"crit": r["crit"], "delay": o.get("delay", 0.0)})
	return {"hit": true, "dmg": r["dmg"], "crit": r["crit"], "killed": not def.alive}


func wake(def: Actor, _src: Actor) -> void:
	if def.kind == "enemy" and def.state != "hunt":
		def.state = "hunt"
		def.last_known = Vector2i(player.x, player.y)
		events.alert.emit({"actor": def})


## Wendet Schaden an (Schild zuerst) und gibt `amount` zurück (nicht den nach dem Schild verbliebenen Schaden; 0, wenn das Ziel schon tot war).
## Optionen: crit, dot, delay. `src` darf null sein (Schaden über Zeit).
func damage(src: Actor, tgt: Actor, amount: int, element: String, o: Dictionary = {}) -> int:
	if not tgt.alive:
		return 0
	var crit: bool = o.get("crit", false)
	var dot: bool = o.get("dot", false)
	var dmg := amount
	if tgt.shield > 0.0:
		var ab := mini(int(tgt.shield), dmg)
		tgt.shield -= float(ab)
		dmg -= ab
		if tgt.shield <= 0.0:
			StatusEffects.remove_status(tgt, "schild")
	tgt.hp -= dmg
	events.hit.emit({"source": src, "target": tgt, "dmg": amount, "absorbed": amount - dmg, "crit": crit, "element": element, "dot": dot, "delay": o.get("delay", 0.0)})
	if not dot:
		var who := ""
		if src != null:
			who = "Du triffst" if src == player else "%s trifft" % src.name
		var crit_txt := " (kritisch!)" if crit else ""
		if tgt == player:
			log_text("%s trifft dich für %d%s." % [src.name if src != null else "Etwas", amount, crit_txt], "hurt")
		else:
			log_text("%s %s für %d%s." % [who, tgt.name, amount, crit_txt], "crit" if crit else "hit")
	elif tgt == player:
		log_text("Du erleidest %d Schaden (%s)." % [amount, element], "hurt")
	if tgt.kind == "enemy":
		wake(tgt, src)
	if tgt.hp <= 0:
		kill(src, tgt)
	if tgt == player:
		cancel_travel()
		events.ui_update.emit({})
	return amount


func heal(a: Actor, n: int) -> int:
	var v := mini(n, a.max_hp - a.hp)
	if v <= 0:
		return 0
	a.hp += v
	events.heal.emit({"target": a, "amount": v})
	return v


func kill(src: Actor, tgt: Actor) -> void:
	tgt.hp = 0
	events.death.emit({"actor": tgt, "killer": src})
	if tgt == player:
		on_player_death()
		return
	var L := level
	L.remove_actor(tgt)
	var t: Dictionary = EnemyTable.ENEMIES[tgt.tpl]
	log_text("%s %s." % [tgt.name, "wird verschrottet" if tgt.robot else "geht zu Boden"], "kill")
	stats["kills"] += 1
	var p := player
	p.kills[tgt.tpl] = int(p.kills.get(tgt.tpl, 0)) + 1
	if not tgt.summoned:
		gain_xp(JsMath.round(float(t["xp"]) * (1.0 + float(tgt.level - 1) * 0.1) * float(diff["xp"])))
	# Beute
	if not tgt.summoned and float(t["loot"]) > 0.0 and rng.chance(float(t["loot"])):
		var tier := Loot.tier_for(L.area_level if L.area_level != 0 else tgt.level)
		for it in Loot.roll_loot(rng, tier, {"robot": t.get("robot", false), "boss": tgt.boss}):
			drop_at(tgt.x, tgt.y, it)
		var gold_range: Array = t["gold"]
		if tgt.boss:
			drop_at(tgt.x, tgt.y, gold_item(rng.int_in(int(gold_range[0]), int(gold_range[1]))))
		elif int(gold_range[1]) > 0:
			drop_at(tgt.x, tgt.y, gold_item(rng.int_in(int(gold_range[0]), int(gold_range[1])) + floori(tgt.level / 2.0)))
	if tgt.boss:
		on_boss_defeated(tgt)
	quests.on_kill(tgt)


func on_boss_defeated(b: Actor) -> void:
	flags["bossKilled"][b.tpl] = true
	log_text("%s wurde ausgeschaltet!" % b.name, "boss")
	events.bossdown.emit({"actor": b})
	events.sfx.emit("victory")
	if b.tpl == "boss_werk":
		drop_at(b.x, b.y, Loot.make_item("kernschluessel", {"rng": rng}))
		log_text("Gerd hinterlässt eine Admin-Schlüsselkarte. Er hat sie wohl nicht mehr gebraucht.", "story")
	if b.tpl == "boss_mama":
		set_mode("victory")
		events.victory.emit({})
	else:  # Rückkehr-Terminal im Bossraum
		level.add_prop("terminal", b.x, b.y, {"return": true})
		log_text("In der Nähe flackert ein Notfall-Terminal auf: „Rückkehr zum Lager möglich.\"", "hint")


func on_player_death() -> void:
	set_mode("dead")
	stats["deaths"] += 1
	cancel_travel()
	events.gameover.emit({})


## Tod: Rückkehr ins Lager ohne Spielverlust – nur etwas Schrauben-Strafe.
func respawn() -> void:
	var p := player
	var loss := floori(float(p.gold) * float(diff["goldLoss"]))
	p.gold -= loss
	p.statuses = []
	p.shield = 0.0
	p.cooldowns = {}
	p.hp = p.max_hp
	set_mode("play")
	enter_level("lager", "spawn")
	var inn: Dictionary = {}
	for n: Dictionary in level.meta["npcs"]:
		if n["id"] == "heinz":
			inn = n
			break
	var spot: Variant = free_near(inn["x"], inn["y"] + 1)
	if spot != null:
		p.x = spot.x
		p.y = spot.y
		update_visibility()
	log_text("Du wachst im Lager auf. Doc Kleber murmelt: „Wieder zusammengeflickt%s.\"" % (", %d Schrauben Bearbeitungsgebühr" % loss if loss != 0 else ""), "story")
	events.respawn.emit({})
	events.ui_update.emit({})


func gain_xp(n: int) -> void:
	var p := player
	if p.level >= Progression.MAX_LEVEL:
		return
	p.xp += n
	events.float_text.emit({"x": p.x, "y": p.y, "text": "+%d EP" % n, "color": "#a8d8ff"})
	while p.level < Progression.MAX_LEVEL and p.xp >= Progression.xp_for_level(p.level):
		p.xp -= Progression.xp_for_level(p.level)
		p.level += 1
		var c: Dictionary = ClassTable.CLASSES[p.class_id]
		for k in c["perLevel"]:
			p.base[k] += c["perLevel"][k]
		p.points += 2
		PlayerStats.recalc(p)
		p.hp = p.max_hp
		log_text("Stufe %d! Du hast 2 Attributspunkte. %s" % [p.level, unlocked_skills_at(p.level)], "levelup")
		events.levelup.emit({"newLevel": p.level})
	events.ui_update.emit({})


func unlocked_skills_at(lvl: int) -> String:
	var c: Dictionary = ClassTable.CLASSES[player.class_id]
	for id: String in c["skills"]:
		if int(SkillTable.SKILLS[id]["level"]) == lvl:
			return "Neue Fertigkeit: %s!" % SkillTable.SKILLS[id]["name"]
	return ""


func spend_point(stat: String) -> bool:
	var p := player
	if p.points <= 0 or not ["str", "agi", "int", "vit"].has(stat):
		return false
	p.points -= 1
	p.base[stat] += 1
	PlayerStats.recalc(p)
	events.ui_update.emit({})
	return true


# ------------------------------------------------------------ Aktionen

func attack(target: Actor) -> bool:
	var p := player
	if not can_attack(target):
		return false
	strike(p, target, {"kind": "ranged" if p.range > 1 else "melee"})
	end_action(100.0)
	return true


func can_attack(target: Actor) -> bool:
	var p := player
	var L := level
	var d := Const.dist(p, target)
	if p.range <= 1:
		return GridOps.adjacent_ok(L, p.x, p.y, target.x, target.y)
	if d > p.range:
		return false
	if p.weapon_cat == "melee":  # Reichweite 2: gerade Linie
		var dx := target.x - p.x
		var dy := target.y - p.y
		if not (dx == 0 or dy == 0 or absi(dx) == absi(dy)):
			return false
		return GridOps.has_los(L, p.x, p.y, target.x, target.y)
	return GridOps.has_los(L, p.x, p.y, target.x, target.y)


func wait() -> bool:
	if mode != "play":
		return false
	player.resting = true
	end_action(100.0, {"rest": true})
	return true


## Rasten: bis 70 % LP, solange keine Gegner sichtbar sind.
func can_rest() -> bool:
	var p := player
	return mode == "play" and hostiles_visible(true).is_empty() and float(p.hp) < float(p.max_hp) * 0.7 and not level.meta.get("safe", false)


func rest_step() -> bool:
	if not can_rest():
		return false
	wait()
	return true


func use_skill(id: String, target: Variant = null) -> bool:
	if mode != "play":
		return false
	var ok := Skillbook.can_use_skill(self, id)
	if not ok["ok"]:
		log_text(ok["reason"], "warn")
		events.sfx.emit("deny")
		return false
	if not Skillbook.execute_skill(self, id, target):
		return false
	player.cooldowns[id] = int(SkillTable.SKILLS[id]["cd"])
	end_action(100.0)
	events.ui_update.emit({})
	return true


# ------------------------------------------------------------ Gegenstände

func find_item(uid: String) -> Variant:
	return Loot.find_by_uid(player.inventory, uid)


func use_item(uid: String, target: Variant = null) -> bool:
	var p := player
	var it: Variant = find_item(uid)
	if it == null or mode != "play":
		return false
	var b: Dictionary = ItemTable.BASES[it["base"]]
	if b.get("slot") != null and b.get("slot") != "":
		return equip(uid)
	if not b.has("use"):
		log_text("%s lässt sich nicht benutzen." % it["name"], "warn")
		return false
	var u: Dictionary = b["use"]
	if u.has("throw"):
		if target == null:
			return false
		return throw_item(it, target)
	if u.has("heal") and p.hp >= p.max_hp and not u.has("cure"):
		log_text("Du bist bereits topfit.", "warn")
		return false
	var any := false
	if u.has("heal"):
		var n := heal(p, JsMath.round(float(p.max_hp) * float(u["heal"])))
		any = n > 0 or any
		log_text("%s: +%d LP." % [it["name"], n], "heal")
	if u.has("cure"):
		for c: String in u["cure"]:
			if p.has_status(c):
				StatusEffects.remove_status(p, c)
				any = true
	if u.has("status"):
		StatusEffects.add_status(self, p, u["status"][0], int(u["status"][1]), u["status"][2])
		any = true
	if not any and not u.has("heal"):
		log_text("Das hätte jetzt keine Wirkung.", "warn")
		return false
	events.sfx.emit("drink")
	consume(it)
	events.fx.emit({"name": "heal", "x": p.x, "y": p.y})
	end_action(100.0)
	return true


func consume(it: Dictionary) -> void:
	it["qty"] -= 1
	if it["qty"] <= 0:
		Loot.remove_item(player.inventory, it)
	events.ui_update.emit({})


func quick_heal() -> bool:
	var p := player
	var missing := p.max_hp - p.hp
	var cands: Array = []
	for i: Dictionary in p.inventory:
		if ItemTable.BASES[i["base"]].get("use", {}).has("heal"):
			cands.append(i)
	if cands.is_empty():
		log_text("Keine Heilmittel im Rucksack.", "warn")
		return false
	var score := func(i: Dictionary) -> float:
		return absf(float(ItemTable.BASES[i["base"]]["use"]["heal"]) * float(p.max_hp) - float(missing))
	StableSort.sort(cands, func(a: Dictionary, b: Dictionary) -> float: return score.call(a) - score.call(b))
	return use_item(cands[0]["uid"])


func throw_item(it: Dictionary, t: Variant) -> bool:
	var p := player
	var L := level
	var th: Dictionary = ItemTable.BASES[it["base"]]["use"]["throw"]
	if Const.dist(p, t) > 6 or not GridOps.has_los(L, p.x, p.y, t.x, t.y):
		log_text("Außer Reichweite oder keine Sicht.", "warn")
		return false
	events.attack.emit({"attacker": p, "target": t, "kind": "throw"})
	events.projectile.emit({"from": Vector2i(p.x, p.y), "to": Vector2i(t.x, t.y), "kind": "grenade", "element": th["element"]})
	events.fx.emit({"name": "blast", "tiles":GridOps.area_tiles(t.x, t.y, int(th["r"])), "element": th["element"], "delay": 0.25})
	for a in L.actors.duplicate():
		if a.kind != "enemy" or not a.alive or maxi(absi(a.x - t.x), absi(a.y - t.y)) > int(th["r"]):
			continue
		var base := rng.int_in(int(th["dmg"][0]), int(th["dmg"][1]))
		var mult := 1.3 if (th["element"] == "elektro" and a.robot) else 1.0
		damage(p, a, maxi(1, JsMath.round(float(base) * mult * (1.0 - float(a.armor) / (float(a.armor) + 120.0)))), th["element"], {"delay": 0.25})
		if a.alive and th.has("stun") and a.robot:
			StatusEffects.add_status(self, a, "betaeubt", int(th["stun"]))
		if a.alive and th.has("burn"):
			StatusEffects.add_status(self, a, "brennen", int(th["burn"]))
	consume(it)
	end_action(100.0)
	return true


func equip(uid: String) -> bool:
	var p := player
	var it: Variant = find_item(uid)
	if it == null or it.get("slot") == null or it.get("slot") == "":
		return false
	var slot: String = it["slot"]
	var old: Variant = p.equipment.get(slot)
	Loot.remove_item(p.inventory, it)
	if old != null:
		p.inventory.append(old)
	p.equipment[slot] = it
	PlayerStats.recalc(p)
	events.sfx.emit("equip")
	log_text("Ausgerüstet: %s" % it["name"], "info")
	events.ui_update.emit({})
	# Ausrüsten kostet im Kampf einen Zug, im Frieden nichts (fair).
	if not hostiles_visible(true).is_empty():
		end_action(100.0)
	return true


func unequip(slot: String) -> bool:
	var p := player
	var it: Variant = p.equipment.get(slot)
	if it == null:
		return false
	if p.inventory.size() >= Loot.INV_CAP:
		log_text("Rucksack voll.", "warn")
		return false
	p.inventory.append(it)
	p.equipment.erase(slot)
	PlayerStats.recalc(p)
	events.ui_update.emit({})
	return true


func drop_item(uid: String) -> bool:
	var p := player
	var it: Variant = find_item(uid)
	if it == null:
		return false
	Loot.remove_item(p.inventory, it)
	drop_at(p.x, p.y, it)
	events.ui_update.emit({})
	return true


# ------------------------------------------------------------ Interaktion

func interact() -> bool:
	if mode != "play":
		return false
	var p := player
	var L := level
	var st: Variant = L.stairs.get("%d,%d" % [p.x, p.y])
	if st != null:
		return use_stairs(st)
	for dir in Const.DIRS8:
		var a := L.actor_at(p.x + dir.x, p.y + dir.y)
		if a != null and a.kind == "npc":
			talk(a)
			return true
	for dir in Const.DIRS8:
		var pr: Variant = L.prop_at(p.x + dir.x, p.y + dir.y)
		if pr != null and TileTable.PROP_DEFS[pr["type"]].get("interact"):
			interact_prop(pr)
			return true
	for dir in Const.DIRS8:
		var pr: Variant = L.prop_at(p.x + dir.x, p.y + dir.y)
		if pr != null and pr.get("text"):
			log_text(pr["text"], "sign")
			return true
	for dir in Const.DIRS8:
		if L.stairs.has("%d,%d" % [p.x + dir.x, p.y + dir.y]):
			travel_to_stairs(p.x + dir.x, p.y + dir.y)
			return true
	log_text("Hier gibt es nichts zu tun.", "hint")
	return false


func travel_to_stairs(x: int, y: int) -> void:
	var st: Dictionary = level.stairs["%d,%d" % [x, y]]
	move_actor(player, x, y)
	update_visibility()
	stair_hint(st)
	end_action(100.0, {"move": true})


func use_stairs(st: Dictionary) -> bool:
	var req: String = st.get("requires", "")
	if req != "":
		var has_key := false
		for i: Dictionary in player.inventory:
			if i["base"] == req:
				has_key = true
				break
		if not has_key:
			log_text("Das Tor ist versiegelt. Display: „Zutritt nur mit Admin-Schlüsselkarte. Bitte klingeln.\" Klingel: defekt.", "warn")
			events.sfx.emit("deny")
			return false
	var from := level.id
	events.sfx.emit("stairs")
	enter_level(st["to"], "stairs", from)
	events.ui_update.emit({})
	return true


func talk(npc: Actor) -> void:
	events.dialog.emit({"npc": npc.npc, "actor": npc})


func interact_prop(prop: Dictionary) -> void:
	var def: Dictionary = TileTable.PROP_DEFS[prop["type"]]
	var p := player
	var kind: String = def["interact"]
	if kind == "chest":
		if prop.get("opened", false):
			log_text("Die Vorratsbox ist leer. Nur Spinnweben – digital.", "hint")
			return
		prop["opened"] = true
		events.chestopen.emit({"prop": prop})
		var tier := Loot.tier_for(level.area_level)
		var items := Loot.roll_loot(rng, tier, {"robot": rng.chance(0.5), "gearChance": 0.55, "boost": 1})
		if items.is_empty():
			items.append(Loot.make_item("schrott", {"rng": rng, "qty": 2}))
		if rng.chance(0.35):
			items.append(Loot.make_item(rng.pick(["nanogel", "pflaster", "antivirus", "emp_granate", "brandsatz"]), {"rng": rng}))
		if level.biome == "ruinen" and rng.chance(0.2) and not has_quest_item("schwarzbrot"):
			items.append(Loot.make_item("schwarzbrot", {"rng": rng}))
		if rng.chance(0.3):
			items.append(Loot.make_item("prozessor", {"rng": rng}))
		var g := gold_item(rng.int_in(6, 14) + tier * 6)
		log_text("Du öffnest die Vorratsbox…", "loot")
		for it in items + [g]:
			drop_at(prop["x"], prop["y"], it)
		end_action(100.0)
		collect_at(prop["x"], prop["y"])
	elif kind == "shrine":
		if prop.get("used", false):
			log_text("Die Reparaturstation zeigt: „Wartungsintervall noch nicht erreicht.\"", "hint")
			return
		prop["used"] = true
		heal(p, JsMath.round(float(p.max_hp) * 0.6))
		p.statuses = p.statuses.filter(func(s: Dictionary) -> bool: return not ["blutung", "gift", "virus", "brennen"].has(s["id"]))
		p.cooldowns = {}
		events.fx.emit({"name": "heal", "x": p.x, "y": p.y})
		log_text("Die Reparaturstation lötet dich zusammen: +60 % LP, Cooldowns zurückgesetzt. „Garantie erloschen.\"", "heal")
		end_action(100.0)
	elif kind == "terminal":
		if prop.get("return", false):
			log_text("Rückkehr-Terminal: „Verbindung wird hergestellt…\"", "info")
			enter_level("lager", "spawn")
			return
		log_text(TERMINAL_TEXTS[(int(prop["x"]) * 7 + int(prop["y"])) % TERMINAL_TEXTS.size()], "sign")


func has_quest_item(base: String) -> bool:
	for i: Dictionary in player.inventory:
		if i["base"] == base:
			return true
	return false


# ------------------------------------------------------------ Zeitablauf

## Beendet eine Spieleraktion: Energie abziehen, regenerieren, Gegner handeln lassen, nächsten Spielerzug beginnen.
## Optionen: rest (true = Rasten, stärkere Regeneration).
func end_action(cost: float = 100.0, o: Dictionary = {}) -> void:
	var p := player
	stats["turns"] += 1
	p.energy -= cost
	# Natürliche Regeneration (nur ohne Gegner in Sicht)
	var calm := hostiles_visible(true).is_empty()
	if calm and p.alive:
		var is_rest: bool = o.get("rest", false)
		var pct := 0.018 if is_rest else 0.004
		if is_rest:
			if float(p.hp) < float(p.max_hp) * 0.7:
				heal(p, maxi(1, JsMath.round(float(p.max_hp) * pct)))
		else:
			p.regen_acc += float(p.max_hp) * pct
		if p.regen_acc >= 1.0:
			heal(p, floori(p.regen_acc))
			p.regen_acc -= floorf(p.regen_acc)
	var guard := 0
	while true:
		while p.energy < 100.0 and mode == "play" and guard < 400:
			guard += 1
			tick()
		if mode != "play":
			break
		turn += 1
		var skip := StatusEffects.start_turn(self, p)
		if not p.alive:
			break
		if not skip:
			break
		log_text("Du bist betäubt und verlierst einen Zug!", "warn")
		p.energy -= 100.0
	update_visibility()
	events.turn.emit({"turn": turn})
	events.ui_update.emit({})


## Ein Energie-Tick für alle: Gegner mit genug Energie handeln (höchste Energie zuerst, bei Gleichstand stabil).
func tick() -> void:
	var L := level
	var p := player
	p.energy += StatusRules.speed_of(p)
	var actors: Array = []
	for a in L.actors:
		if a.kind == "enemy" and a.alive:
			actors.append(a)
	for a: Actor in actors:
		a.energy += StatusRules.speed_of(a)
	for pass_no in 3:
		var acted := false
		var ready: Array = []
		for a: Actor in actors:
			if a.alive and a.energy >= 100.0:
				ready.append(a)
		StableSort.sort(ready, func(a: Actor, b: Actor) -> float: return b.energy - a.energy)
		for a: Actor in ready:
			if not a.alive or mode != "play":
				continue
			a.energy -= 100.0
			acted = true
			var skip := StatusEffects.start_turn(self, a)
			if not a.alive or skip:
				if skip and a.alive:
					events.skipturn.emit({"actor": a})
				continue
			EnemyAi.take_turn(self, a)
			if not p.alive:
				return
		if not acted:
			break


# ------------------------------------------------------------ Reisen / Erkunden (siehe navigator.gd)

func plan_path(x: int, y: int) -> Variant:
	return nav.plan_path(x, y)


func start_travel(x: int, y: int) -> bool:
	return nav.start_travel(x, y)


func travel_step() -> bool:
	return nav.travel_step()


func follow_path(path: Array) -> bool:
	return nav.follow_path(path)


func explore_step() -> String:
	return nav.explore_step()


# ------------------------------------------------------------ Hilfen für die UI

func autosave() -> void:
	events.autosave.emit({})


## Beschreibung eines Feldes für Tooltips; null, wenn noch unerkundet.
func describe_tile(x: int, y: int) -> Variant:
	var L := level
	if not L.in_bounds(x, y) or L.explored[y * L.w + x] == 0:
		return null
	var vis := L.visible[y * L.w + x] != 0
	var info := {"x": x, "y": y, "visible": vis, "tile": TileTable.TILE_DEFS[L.tile_at(x, y)]["name"]}
	if vis:
		info["actor"] = L.actor_at(x, y)
		info["items"] = L.items_at(x, y)
	var pr: Variant = L.prop_at(x, y)
	if pr == null:
		var list := L.props_at(x, y)
		pr = list[0] if not list.is_empty() else null
	info["prop"] = pr
	return info
