class_name Playthrough
extends RefCounted
## Spielt die von der JS-Version aufgezeichneten Kommandos (tests/golden/playthrough_*.json.gz) nach und erzeugt Snapshots im
## selben Format (aus der gelöschten JS-Version, siehe tests/golden/README.md). Auch vom Bot und vom Smoke-Test nutzbar.

var game: Game
var svc: Services
var fresh: Array[String] = []


func _init(g: Game = null) -> void:
	game = g if g != null else Game.new()
	svc = Services.new(game)
	game.events.log.connect(func(e: Dictionary) -> void: fresh.append(e["text"]))


## Führt ein Kommando aus (Wörterbuch aus dem Skript). Liefert das Ergebnis wie in JS (true/false/String).
func apply(cmd: Dictionary) -> Variant:
	var g := game
	var p := g.player
	match cmd["c"]:
		"newgame":
			g.new_game({"classId": cmd["classId"], "name": cmd["name"], "difficulty": cmd["difficulty"], "seed": int(cmd["seed"])})
			return true
		"cheat":
			if cmd.get("level"):
				p.level = int(cmd["level"])
				PlayerStats.recalc(p)
			if cmd.has("gold"):
				p.gold = int(cmd["gold"])
			if cmd.get("hp"):
				p.hp = p.max_hp
			return true
		"enter":
			g.enter_level(cmd["id"], cmd.get("arrive", "spawn"), cmd.get("from", ""))
			return true
		"teleport":
			p.x = int(cmd["x"])
			p.y = int(cmd["y"])
			g.update_visibility()
			return true
		"step":
			return g.step(int(cmd["dx"]), int(cmd["dy"]))
		"explore":
			return g.explore_step()
		"travel":
			var ok := g.start_travel(int(cmd["x"]), int(cmd["y"]))
			var i := 0
			while i < 300 and g.nav.travel != null and g.mode == "play":
				ok = g.travel_step() or ok
				i += 1
			return ok
		"attack":
			var a := g.level.actor_at(int(cmd["x"]), int(cmd["y"]))
			return g.attack(a) if a != null else false
		"skill":
			return g.use_skill(cmd["id"], Vector2i(int(cmd["x"]), int(cmd["y"])) if cmd.has("x") else null)
		"wait":
			return g.wait()
		"rest":
			return g.rest_step()
		"quickheal":
			return g.quick_heal()
		"useitem":
			var idx := int(cmd["slot"])
			if idx >= p.inventory.size():
				return false
			return g.use_item(p.inventory[idx]["uid"], Vector2i(int(cmd["x"]), int(cmd["y"])) if cmd.has("x") else null)
		"equip":
			var idx := int(cmd["slot"])
			return g.equip(p.inventory[idx]["uid"]) if idx < p.inventory.size() else false
		"unequip":
			return g.unequip(cmd["slot"])
		"drop":
			var idx := int(cmd["slot"])
			return g.drop_item(p.inventory[idx]["uid"]) if idx < p.inventory.size() else false
		"interact":
			return g.interact()
		"pickup":
			g.pickup_here()
			return true
		"point":
			return g.spend_point(cmd["stat"])
		"accept":
			return g.quests.accept(cmd["id"])
		"turnin":
			return g.quests.turn_in(cmd["id"])
		"buy":
			var s := svc.stock()
			var all: Array = s["consumables"] + s["gear"]
			var idx := int(cmd["idx"])
			return svc.buy(all[idx]["uid"]) if idx < all.size() else false
		"sell":
			var idx := int(cmd["slot"])
			return svc.sell(p.inventory[idx]["uid"], int(cmd.get("qty", 1))) if idx < p.inventory.size() else false
		"upgrade":
			return svc.upgrade(cmd["slot"])
		"heal_service":
			return svc.heal()
		"rest_service":
			return svc.rest()
		"respawn":
			g.respawn()
			return true
	push_error("unbekanntes Kommando " + str(cmd["c"]))
	return false


static func _item_snap(it: Dictionary) -> Array:
	return [it["base"], it["qty"], it["rarity"], it["name"], it.get("plus", 0)]


## Zustandsauszug im Format von `snapshot()` in export_golden.mjs.
func snapshot() -> Dictionary:
	var g := game
	var p := g.player
	var L := g.level
	var cd := {}
	for k in p.cooldowns:
		if p.cooldowns[k] > 0:
			cd[k] = p.cooldowns[k]
	var st: Array = []
	for s: Dictionary in p.statuses:
		st.append([s["id"], s["turns"], s["power"]])
	var inv: Array = []
	for it: Dictionary in p.inventory:
		inv.append(_item_snap(it))
	var eq := {}
	for k in p.equipment:
		eq[k] = _item_snap(p.equipment[k])
	var en: Array = []
	for a in L.actors:
		if a.kind == "enemy":
			en.append([a.tpl, a.x, a.y, a.hp, a.state, a.energy, a.statuses.size(), a.pending["tiles"].size() if a.pending != null else 0])
	var q := {}
	for k in g.quests.state:
		q[k] = [g.quests.state[k]["status"], g.quests.status(k)]
	var logs := fresh.duplicate()
	fresh.clear()
	return {
		"t": g.turn, "m": g.mode, "L": L.id, "rng": g.rng.s,
		"p": [p.x, p.y, p.hp, p.max_hp, p.energy, p.xp, p.level, p.gold, p.shield, p.points],
		"cd": cd, "st": st, "inv": inv, "eq": eq, "en": en, "gi": L.items.size(), "ks": g.stats["kills"], "q": q, "log": logs,
	}
