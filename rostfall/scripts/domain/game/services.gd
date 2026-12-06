class_name Services
extends RefCounted
## Alle Dienste der Lager-NPCs: Händler, Schmied, Heiler, Wirt (src/game/services.js). Arbeitet auf dem Game-Objekt, ohne UI.

const CONSUMABLES: Array[String] = ["nanogel", "pflaster", "konserve", "antivirus", "adrenalin", "emp_granate", "brandsatz"]
const MAX_PLUS := 5

var g: Game


func _init(game: Game) -> void:
	g = game


static func buy_price(it: Dictionary) -> int:
	return maxi(1, JsMath.round(float(it["value"]) * 1.9))


static func sell_price(it: Dictionary) -> int:
	return maxi(1, JsMath.round(float(it["value"]) * 0.45))


static func upgrade_cost(it: Dictionary) -> int:
	var value: float = float(it["value"]) if it.get("value", 0) else 20.0
	return JsMath.round((20.0 + value * 0.4) * pow(1.7, float(it.get("plus", 0))))


static func heal_cost(p: Player) -> int:
	return 0 if p.level <= 3 else 4 + p.level * 3


## Sortiment des Händlers {consumables, gear}; wird beim ersten Aufruf gewürfelt und bleibt bis zur Rückkehr ins Lager.
func stock() -> Dictionary:
	if g.shop == null:
		var tier := Loot.tier_for(g.player.level + 1)
		var items: Array = []
		for id in CONSUMABLES:
			var it := Loot.make_item(id, {"rng": g.rng, "qty": 99})
			it["infinite"] = true
			items.append(it)
		var gear: Array = []
		for i in 8:
			var it: Variant = Loot.random_gear(g.rng, tier)
			if it != null:
				gear.append(it)
		g.shop = {"consumables": items, "gear": gear}
	return g.shop


func buy(uid: String) -> bool:
	var p := g.player
	var s := stock()
	var it: Variant = Loot.find_by_uid(s["consumables"] + s["gear"], uid)
	if it == null:
		return false
	var price := buy_price(it)
	if p.gold < price:
		g.log_text("Zu wenig Schrauben. Schorsch: „Ich akzeptiere auch Dankbarkeit. Aber nur theoretisch.\"", "warn")
		g.events.sfx.emit("deny")
		return false
	var fresh: Dictionary = Loot.make_item(it["base"], {"rng": g.rng, "qty": 1}) if it.get("infinite", false) else it
	if not Loot.add_to_inventory(p.inventory, fresh):
		g.log_text("Rucksack voll.", "warn")
		return false
	p.gold -= price
	if not it.get("infinite", false):
		Loot.remove_item(s["gear"], it)
	g.events.sfx.emit("coin")
	g.log_text("Gekauft: %s (−%d)" % [fresh["name"], price], "loot")
	g.quests.refresh()
	g.events.ui_update.emit({})
	return true


func sell(uid: String, qty: int = 1) -> bool:
	var p := g.player
	var it: Variant = g.find_item(uid)
	if it == null:
		return false
	if it["cat"] == "quest":
		g.log_text("Questgegenstände verkauft man nicht. Schorsch: „Leider.\"", "warn")
		return false
	var n := maxi(1, mini(qty, int(it.get("qty", 1))))
	var price := sell_price(it) * n
	p.gold += price
	it["qty"] = int(it.get("qty", 1)) - n
	if it["qty"] <= 0:
		Loot.remove_item(p.inventory, it)
	g.events.sfx.emit("coin")
	g.log_text("Verkauft: %s%s (+%d)" % [it["name"], " ×%d" % n if n > 1 else "", price], "loot")
	g.quests.refresh()
	g.events.ui_update.emit({})
	return true


func upgrade(slot: String) -> bool:
	var p := g.player
	var it: Variant = p.equipment.get(slot)
	if it == null or not (it.has("dmg") or it.get("armor", 0)):
		return false
	if int(it.get("plus", 0)) >= MAX_PLUS:
		g.log_text("Dr. Lötzinn: „Mehr geht nicht. Physik hat Grenzen. Meine Geduld auch.\"", "warn")
		return false
	var c := upgrade_cost(it)
	if p.gold < c:
		g.log_text("Nicht genug Schrauben.", "warn")
		g.events.sfx.emit("deny")
		return false
	p.gold -= c
	it["plus"] = int(it.get("plus", 0)) + 1
	var rx := RegEx.new()
	rx.compile(" \\+\\d$")
	it["name"] = rx.sub(it["name"], "") + " +%d" % it["plus"]
	PlayerStats.recalc(p)
	g.events.sfx.emit("equip")
	g.log_text("%s aufgerüstet." % it["name"], "loot")
	g.events.ui_update.emit({})
	return true


func heal() -> bool:
	var p := g.player
	var c := heal_cost(p)
	if p.hp >= p.max_hp and p.statuses.is_empty():
		g.log_text("Doc Kleber: „Du bist gesund. Verdächtig gesund.\"", "info")
		return false
	if p.gold < c:
		g.log_text("Doc Kleber: „Ohne Schrauben nur Pflaster. Bunte.\"", "warn")
		return false
	p.gold -= c
	g.heal(p, p.max_hp)
	p.statuses = []
	p.shield = 0.0
	g.events.fx.emit({"name": "heal", "x": p.x, "y": p.y})
	g.events.sfx.emit("drink")
	g.log_text("Doc Kleber klebt dich zusammen%s. LP voll." % (" (−%d)" % c if c != 0 else ""), "heal")
	g.events.ui_update.emit({})
	return true


func rest() -> bool:
	var p := g.player
	p.hp = p.max_hp
	p.statuses = []
	p.shield = 0.0
	p.cooldowns = {}
	g.events.sfx.emit("drink")
	g.log_text("Du schläfst auf der Pritsche. Die Maschinen träumen nicht – du auch nicht. Spielstand gesichert.", "heal")
	g.events.ui_update.emit({})
	g.events.save.emit({})
	return true
