class_name Loot
extends RefCounted
## Gegenstände erzeugen, Beute würfeln, Inventar-Stapel (src/game/loot.js). Gegenstände sind Dictionaries.

const ItemTable = preload("res://scripts/data/items.gd")

const INV_CAP := 32


static func new_uid() -> String:
	return Entities.next_uid()


## Erzeugt eine Gegenstandsinstanz. Optionen: rng, rarity, qty, tier (≈ Tiefe/Stufe; rarity optional erzwingen).
static func make_item(base_id: String, o: Dictionary = {}) -> Dictionary:
	var rng: Rng = o.get("rng")
	var rarity: int = o.get("rarity", 0)
	var qty: int = o.get("qty", 1)
	var tier: int = o.get("tier", 1)
	var b: Dictionary = ItemTable.BASES[base_id]
	var it := {"uid": new_uid(), "base": base_id, "name": b["name"], "cat": b["cat"], "slot": b.get("slot"), "icon": b.get("icon"), "rarity": 0, "qty": qty, "value": b.get("value", 0), "desc": b.get("desc", "")}
	if b.has("stack") and b["stack"]:
		it["stack"] = b["stack"]
		return it
	if b["cat"] == "junk" or b["cat"] == "quest":
		return it
	# Ausrüstung
	it["rarity"] = rarity
	it["mods"] = b.get("mods", {}).duplicate()
	if b.has("dmg"):
		it["dmg"] = b["dmg"].duplicate()
	if b.get("armor", 0):
		it["armor"] = b["armor"]
	for k in ["acc", "dodge", "crit"]:
		if b.get(k, 0):
			it["mods"][k] = it["mods"].get(k, 0) + b[k]
	if b.get("range", 0):
		it["range"] = b["range"]
	if b.get("element", "") != "":
		it["element"] = b["element"]
	if rarity > 0 and rng != null:
		var r: Dictionary = ItemTable.RARITY[rarity]
		var scale := 1.0 + float(maxi(0, tier - 1)) * 0.25
		if it.has("dmg"):
			it["dmg"] = it["dmg"].map(func(v: Variant) -> int: return JsMath.round(float(v) * float(r["mult"])))
		if it.get("armor", 0):
			it["armor"] = JsMath.round(float(it["armor"]) * float(r["mult"]))
		var pool: Array = []
		for a in ItemTable.AFFIXES:
			if a["slots"].has(b.get("slot")) and int(a.get("min", 0)) <= rarity:
				pool.append(a)
		var picked: Array = []
		var i := 0
		while i < int(r["affixes"]) and pool.size() > 0:
			var a: Dictionary = pool.pop_at(rng.int_in(0, pool.size() - 1))
			picked.append(a)
			for k in a["mods"]:
				var val := maxi(1, JsMath.round(float(a["mods"][k]) * scale))
				if k == "armor":
					it["armor"] = it.get("armor", 0) + val
				else:
					it["mods"][k] = it["mods"].get(k, 0) + val
			i += 1
		if picked.size() > 0:
			it["name"] = "%s-%s" % [picked[0]["prefix"], b["name"]]
		if rarity >= 4:
			var cat: String = b["cat"]
			var names: Array = ItemTable.RELIC_NAMES.get(cat, ItemTable.RELIC_NAMES["trinket"])
			it["name"] += " " + str(rng.pick(names))
		it["value"] = JsMath.round(float(b["value"]) * (1.0 + float(rarity) * 0.9))
	it["plus"] = 0
	return it


## Wählt eine Basis passend zur Tiefe. filter: Callable(base) -> bool. Gibt die Basis-ID oder null zurück.
static func random_base(rng: Rng, tier: int, filter: Callable) -> Variant:
	var bump := 1 if rng.chance(0.12) else 0
	var lo := maxi(1, tier - 1)
	while lo >= 1:
		var list: Array = []
		for id in ItemTable.BASES:
			var b: Dictionary = ItemTable.BASES[id]
			if int(b["tier"]) <= tier + bump and int(b["tier"]) >= lo and filter.call(b):
				list.append(id)
		if list.size() > 0:
			return rng.pick(list)
		lo -= 1
	return null


## Gegenstandsstufe aus Gebietsstufe: 1-2 → 1, 3-5 → 2, 6-8 → 3, 9+ → 4.
static func tier_for(area_level: int) -> int:
	return mini(4, maxi(1, int(ceil((float(area_level) - 0.5) / 2.6))))


static func roll_rarity(rng: Rng, tier: int, bonus: float = 0.0) -> int:
	var r := rng.next() - bonus * 0.02
	var t := 0.012 * float(tier)
	if r < 0.01 + t * 0.4:
		return 4
	if r < 0.05 + t:
		return 3
	if r < 0.18 + t * 2.0:
		return 2
	if r < 0.42 + t * 2.0:
		return 1
	return 0


## Zufällige Ausrüstung. Optionen: slot, minRarity, bonus. Gibt null zurück, wenn nichts passt.
static func random_gear(rng: Rng, tier: int, o: Dictionary = {}) -> Variant:
	var slot: Variant = o.get("slot")
	var id: Variant = random_base(rng, tier, func(b: Dictionary) -> bool: return b.get("slot") != null and (slot == null or b["slot"] == slot))
	if id == null:
		return null
	return make_item(id, {"rng": rng, "rarity": maxi(int(o.get("minRarity", 0)), roll_rarity(rng, tier, float(o.get("bonus", 0)))), "tier": tier})


## Beute-Tabelle: tier = Tiefe/Stufe des Ortes. Optionen: robot, boost, gearChance, boss.
static func roll_loot(rng: Rng, tier: int, o: Dictionary = {}) -> Array:
	var robot: bool = o.get("robot", false)
	var boost := float(o.get("boost", 1.0))
	var gear_chance := float(o.get("gearChance", 0.12))
	var out: Array = []
	if o.get("boss", false):
		out.append(random_gear(rng, tier + 1, {"minRarity": 2}))
		out.append(random_gear(rng, tier + 1, {"minRarity": 2, "bonus": 4}))
		out.append(make_item("nanogel", {"rng": rng, "qty": rng.int_in(1, 3)}))
		return out.filter(func(x: Variant) -> bool: return x != null)
	if rng.chance(gear_chance * boost):
		out.append(random_gear(rng, tier))
	var r := rng.next()
	if robot:
		if r < 0.5:
			out.append(make_item("schrott", {"rng": rng, "qty": rng.int_in(1, 3)}))
		elif r < 0.75:
			out.append(make_item("platine", {"rng": rng}))
		elif r < 0.87 and tier >= 1:
			out.append(make_item("prozessor", {"rng": rng}))
		elif r < 0.93:
			out.append(make_item("emp_granate", {"rng": rng}))
	else:
		if r < 0.28:
			out.append(make_item("konserve", {"rng": rng}))
		elif r < 0.46:
			out.append(make_item("pflaster", {"rng": rng}))
		elif r < 0.56:
			out.append(make_item("nanogel", {"rng": rng}))
		elif r < 0.64:
			out.append(make_item("antivirus", {"rng": rng}))
		elif r < 0.70:
			out.append(make_item("brandsatz", {"rng": rng}))
		elif r < 0.74:
			out.append(make_item("adrenalin", {"rng": rng}))
		elif r < 0.9:
			out.append(make_item("schrott", {"rng": rng}))
	return out.filter(func(x: Variant) -> bool: return x != null)


## Stack-Handling im Inventar; liefert true, wenn aufgenommen.
static func add_to_inventory(inv: Array, item: Dictionary, cap: int = INV_CAP) -> bool:
	if item.get("stack", 0):
		for ex: Dictionary in inv:
			if ex["base"] == item["base"] and ex["qty"] < item["stack"]:
				var free: int = ex["stack"] - ex["qty"]
				var moved: int = mini(free, item["qty"])
				ex["qty"] += moved
				item["qty"] -= moved
				if item["qty"] <= 0:
					return true
				break
	if inv.size() >= cap:
		return false
	inv.append(item)
	return true


## Entfernt genau dieses Objekt (Identität, nicht Gleichheit) aus dem Array.
static func remove_item(inv: Array, it: Dictionary) -> void:
	for i in inv.size():
		if is_same(inv[i], it):
			inv.remove_at(i)
			return


static func find_by_uid(list: Array, uid: String) -> Variant:
	for it: Dictionary in list:
		if it["uid"] == uid:
			return it
	return null


static func item_tier(it: Dictionary) -> int:
	return int(ItemTable.BASES[it["base"]].get("tier", 1)) if ItemTable.BASES.has(it["base"]) else 1
