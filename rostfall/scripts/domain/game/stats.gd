class_name PlayerStats
extends RefCounted
## Abgeleitete Spielerwerte aus Basiswerten und Ausrüstung (src/game/stats.js).

const SLOTS: Array[String] = ["weapon", "offhand", "head", "body", "feet", "ring", "amulet"]


## Summe der Ausrüstungsboni.
static func gear_mods(p: Player) -> Dictionary:
	var m := {"str": 0, "agi": 0, "int": 0, "vit": 0, "armor": 0, "hp": 0, "acc": 0, "dodge": 0, "crit": 0, "dmg": 0}
	for slot in SLOTS:
		var it: Variant = p.equipment.get(slot)
		if it == null:
			continue
		if it.get("slot") != "weapon" and it.get("armor", 0) != 0:
			m["armor"] += it["armor"] + it.get("plus", 0)
		var mods: Dictionary = it.get("mods", {})
		for k in mods:
			m[k] = m.get(k, 0) + mods[k]
	return m


static func _r1(x: float) -> float:
	return float(JsMath.round(x * 10.0)) / 10.0


## Berechnet abgeleitete Werte des Spielers neu.
static func recalc(p: Player) -> Player:
	var g := gear_mods(p)
	var s := {}
	for k in ["str", "agi", "int", "vit"]:
		s[k] = floori(float(p.base[k])) + int(g[k])
	p.totals = s
	var w: Variant = p.equipment.get("weapon")
	var cat: String = w["cat"] if w != null else "melee"
	var wd: Array = w["dmg"] if w != null else [2, 3]
	var plus: float = float(w.get("plus", 0)) * 1.0 if w != null else 0.0
	var scale: float
	if cat == "melee":
		scale = float(s["str"]) * 0.6
	elif cat == "ranged":
		scale = float(s["agi"]) * 0.6
	else:
		scale = float(s["int"]) * 0.8
	var gd := float(g["dmg"])
	p.dmg = [_r1(float(wd[0]) + plus + scale + gd), _r1(float(wd[1]) + plus + scale + gd)]
	p.range = int(w.get("range", 1)) if w != null else 1
	p.weapon_cat = cat
	if w != null and w.get("element") != null and w.get("element") != "":
		p.element = w["element"]
	else:
		p.element = "elektro" if cat == "focus" else "physisch"
	var old_max: int = p.max_hp if p.max_hp != 0 else 1
	p.max_hp = JsMath.round(34.0 + float(s["vit"]) * 6.0 + float(p.level) * 4.0 + float(g["hp"]))
	if p.hp > 0:
		p.hp = mini(p.max_hp, p.hp + maxi(0, p.max_hp - old_max))
	p.armor = JsMath.round(float(g["armor"]) + float(s["vit"]) * 0.3)
	p.acc = float(JsMath.round(78.0 + float(s["agi"]) * 1.1 + float(g["acc"])))
	p.dodge = JsMath.round(float(s["agi"]) * 0.9 + float(g["dodge"]))
	p.crit = _r1(4.0 + float(s["agi"]) * 0.5 + float(g["crit"]))
	var sp := 3.0 + float(s["int"]) * 0.9 + float(p.level) * 0.5 + gd
	p.spell = [_r1(sp * 0.85), _r1(sp * 1.15)]
	return p
