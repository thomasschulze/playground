class_name BotGear
extends RefCounted
## Ausrüstungs- und Lagerverhalten des Bots: bessere Beute anlegen, im Lager verkaufen, beim Händler kaufen, beim Schmied aufrüsten,
## Heilmittel nachfüllen. Nutzt ausschließlich die öffentlichen Befehle von Game/Services – so wie ein Mensch es im Spiel täte.

const ItemTable = preload("res://scripts/data/items.gd")

## Heilmittel, die der Bot vorrätig halten will (Anzahl über alle Stapel).
const HEAL_STOCK := 6
## Ab dieser Menge Schrauben wird beim Händler zugekauft; so viel bleibt mindestens für Heilmittel übrig.
const HEAL_RESERVE := 120
const HEAL_BASES: Array[String] = ["nanogel", "konserve", "pflaster"]
const SMITH_SLOTS: Array[String] = ["weapon", "body", "head", "feet", "offhand"]


## Gesamtwert einer Ausrüstung für den Vergleich (grob, aber für den Bot genug): Waffenschaden, Rüstung, Boni, Aufrüstung.
static func score(item: Variant) -> float:
	if item == null:
		return 0.0  # leerer Platz
	var it: Dictionary = item
	var s := 0.0
	if it.has("dmg"):
		s += (float(it["dmg"][0]) + float(it["dmg"][1])) * 1.5
	s += float(it.get("armor", 0)) * 2.0
	for k: String in it.get("mods", {}):
		s += float(it["mods"][k]) * 0.8
	s += float(it.get("plus", 0)) * 2.0
	return s


## Darf `it` den Platz belegen, den `old` gerade füllt? Waffen nur der eigenen Gattung (sonst passen die Fertigkeiten nicht), Nebenhand ebenso.
static func fits(it: Dictionary, old: Variant) -> bool:
	if it.get("slot") == null or it["slot"] == "":
		return false
	var slot: String = it["slot"]
	if slot == "weapon" or slot == "offhand":
		return old != null and it["cat"] == old["cat"]
	return true


## Legt in Ruhe alles an, was besser ist als das Getragene. Gibt zurück, ob etwas gewechselt wurde.
static func equip_best(g: Game) -> bool:
	var p := g.player
	var changed := false
	var again := true
	while again:
		again = false
		for it: Dictionary in p.inventory:
			var slot: Variant = it.get("slot")
			if slot == null or slot == "":
				continue
			var old: Variant = p.equipment.get(slot)
			if not fits(it, old):
				continue
			if old == null or score(it) > score(old) + 0.5:
				if g.equip(it["uid"]):
					changed = true
					again = true
					break
	return changed


static func heal_count(g: Game) -> int:
	var n := 0
	for i: Dictionary in g.player.inventory:
		if HEAL_BASES.has(i["base"]):
			n += int(i["qty"])
	return n


## Ein Lagerbesuch: anlegen, überflüssiges verkaufen, Ausrüstung kaufen, aufrüsten, Heilmittel nachfüllen, rasten.
static func town_visit(g: Game) -> Dictionary:
	var sv := Services.new(g)
	var p := g.player
	var report := {"sold": 0, "bought": 0, "upgrades": 0, "equipped": 0}
	if equip_best(g):
		report["equipped"] += 1
	# Verkaufen: Schrott und Ausrüstung, die nichts bringt (nicht besser als das Getragene)
	for it: Dictionary in p.inventory.duplicate():
		var sellable: bool = it["cat"] == "junk"
		if it.get("slot") != null and it.get("slot") != "":
			var old: Variant = p.equipment.get(it["slot"])
			sellable = old != null and score(it) <= score(old) + 0.5
		if sellable and sv.sell(it["uid"], int(it["qty"])):
			report["sold"] += 1
	# Kaufen: Ausrüstung, die den Platz klar verbessert und bezahlbar bleibt (Reserve für Heilmittel)
	var bought_any := true
	while bought_any:
		bought_any = false
		var best: Variant = null
		var best_gain := 0.0
		for it: Dictionary in sv.stock()["gear"]:
			var old: Variant = p.equipment.get(it.get("slot"))
			if not fits(it, old) or Services.buy_price(it) > p.gold - HEAL_RESERVE:
				continue
			var gain := score(it) - score(old)
			if gain > best_gain + 1.0:
				best = it
				best_gain = gain
		if best != null and sv.buy(best["uid"]):
			report["bought"] += 1
			bought_any = true
			if equip_best(g):
				report["equipped"] += 1
	# Aufrüsten: reihum der Platz mit der geringsten Stufe, solange mehr als die Reserve bleibt
	var upgraded := true
	while upgraded:
		upgraded = false
		var pick := ""
		var pick_plus := 99
		for slot in SMITH_SLOTS:
			var eq: Variant = p.equipment.get(slot)
			if eq == null or not (eq.has("dmg") or eq.get("armor", 0)):
				continue
			var plus := int(eq.get("plus", 0))
			if plus < Services.MAX_PLUS and plus < pick_plus and Services.upgrade_cost(eq) <= p.gold - HEAL_RESERVE:
				pick = slot
				pick_plus = plus
		if pick != "" and sv.upgrade(pick):
			report["upgrades"] += 1
			upgraded = true
	# Heilmittel nachfüllen: erst Nanogel, bis der Vorrat steht
	while heal_count(g) < HEAL_STOCK:
		var bought := false
		for base in HEAL_BASES:
			for it: Dictionary in sv.stock()["consumables"]:
				if it["base"] == base and Services.buy_price(it) <= p.gold and sv.buy(it["uid"]):
					bought = true
					break
			if bought:
				break
		if not bought:
			break
	if p.hp < p.max_hp:
		sv.heal()
		sv.rest()
	return report
