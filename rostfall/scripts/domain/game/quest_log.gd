class_name QuestLog
extends RefCounted
## Quest-Fortschritt (src/game/quests.js). status: "active" | "ready" (alle Ziele erfüllt) | "done" (abgegeben).

const QuestTable = preload("res://scripts/data/quests.gd")

const STATUS_NONE := "none"
const STATUS_ACTIVE := "active"
const STATUS_READY := "ready"
const STATUS_DONE := "done"

var game: Game
var state := {}  # Quest-ID → {status, progress: [int]}


func _init(p_game: Game) -> void:
	game = p_game


func get_state(id: String) -> Variant:
	return state.get(id)


## Status wird aus dem Fortschritt abgeleitet (active/ready), nie veraltet. "none", wenn nie angenommen.
func status(id: String) -> String:
	if not state.has(id):
		return "none"
	var st: Dictionary = state[id]
	if st["status"] == "done":
		return "done"
	var q: Dictionary = QuestTable.QUESTS[id]
	var pr := progress_of(id)
	for i in q["objectives"].size():
		if pr[i] < int(q["objectives"][i]["count"]):
			return "active"
	return "ready"


func available(id: String) -> bool:
	var q: Dictionary = QuestTable.QUESTS[id]
	if state.has(id):
		return false
	if q.has("needs") and status(q["needs"]) != "done":
		return false
	return true


func accept(id: String) -> bool:
	if not available(id):
		return false
	var q: Dictionary = QuestTable.QUESTS[id]
	var prog: Array = []
	for o in q["objectives"]:
		prog.append(0)
	state[id] = {"status": "active", "progress": prog}
	game.log_text("Neue Aufgabe: %s" % q["title"], "quest")
	game.events.sfx.emit("quest")
	refresh()
	return true


## Gesammelte Menge für Sammel-Ziele (sonst null).
func count(obj: Dictionary) -> Variant:
	if obj["type"] == "collect":
		var n := 0
		for it: Dictionary in game.player.inventory:
			if it["base"] == obj["item"]:
				n += int(it["qty"])
		return n
	return null


func progress_of(id: String) -> Array:
	var q: Dictionary = QuestTable.QUESTS[id]
	var st: Dictionary = state[id]
	var out: Array = []
	for i in q["objectives"].size():
		var o: Dictionary = q["objectives"][i]
		if st["status"] == "done":
			out.append(int(o["count"]))
		elif o["type"] == "collect":
			out.append(mini(int(o["count"]), int(count(o))))
		else:
			out.append(mini(int(o["count"]), int(st["progress"][i])))
	return out


func refresh() -> void:
	for id in state.keys():
		var st: Dictionary = state[id]
		if st["status"] == "done":
			continue
		var q: Dictionary = QuestTable.QUESTS[id]
		var pr := progress_of(id)
		var complete := true
		for i in q["objectives"].size():
			if pr[i] < int(q["objectives"][i]["count"]):
				complete = false
				break
		if complete and st["status"] == "active":
			st["status"] = "ready"
			game.log_text("Aufgabe erfüllt: %s – melde dich bei %s." % [q["title"], QuestTable.NPCS[q["giver"]]["name"]], "quest")
			game.events.sfx.emit("quest")
		elif not complete and st["status"] == "ready":
			st["status"] = "active"
	game.events.ui_update.emit({})


func on_kill(actor: Actor) -> void:
	for id in state:
		var st: Dictionary = state[id]
		if st["status"] != "active":
			continue
		var objs: Array = QuestTable.QUESTS[id]["objectives"]
		for i in objs.size():
			var o: Dictionary = objs[i]
			if (o["type"] == "kill" or o["type"] == "boss") and o["target"] == actor.tpl:
				st["progress"][i] += 1
	refresh()


func turn_in(id: String) -> bool:
	var q: Dictionary = QuestTable.QUESTS[id]
	var g := game
	var p := g.player
	if not state.has(id) or status(id) != "ready":
		return false
	var st: Dictionary = state[id]
	for o: Dictionary in q["objectives"]:
		if o["type"] == "collect":
			var need: int = int(o["count"])
			for it: Dictionary in p.inventory.duplicate():
				if it["base"] == o["item"] and need > 0:
					var t := mini(need, int(it["qty"]))
					it["qty"] -= t
					need -= t
					if it["qty"] <= 0:
						Loot.remove_item(p.inventory, it)
	var r: Dictionary = q["reward"]
	st["status"] = "done"
	if r.get("gold", 0):
		p.gold += int(r["gold"])
		g.log_text("+%d Schrauben" % int(r["gold"]), "loot")
	if r.has("item"):
		_give(Loot.make_item(r["item"], {"rng": g.rng, "qty": int(r.get("qty", 1))}))
	if r.has("gear"):
		var it: Variant = Loot.random_gear(g.rng, Loot.tier_for(p.level + 1), {"slot": r["gear"].get("slot"), "minRarity": int(r["gear"].get("rarity", 0))})
		if it != null:
			_give(it)
			g.log_text("Belohnung: %s" % it["name"], "loot")
	g.log_text("Aufgabe abgeschlossen: %s" % q["title"], "quest")
	g.events.sfx.emit("quest")
	if r.get("xp", 0):
		g.gain_xp(int(r["xp"]))
	refresh()
	return true


func _give(it: Dictionary) -> void:
	if Loot.add_to_inventory(game.player.inventory, it):
		return
	game.drop_at(game.player.x, game.player.y, it)
	game.log_text("Rucksack voll – %s liegt zu deinen Füßen." % it["name"], "warn")


func serialize() -> Dictionary:
	return state


func load_state(s: Variant) -> void:
	state = s if s != null else {}
