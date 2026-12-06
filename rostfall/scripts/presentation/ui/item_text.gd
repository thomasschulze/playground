class_name ItemText
extends RefCounted
## BBCode-Texte für Tooltips (src/ui/format.js `itemTip` und Verwandte). Reine Funktionen über Datentabellen und Zustand –
## keine Szenenknoten. Farben der Seltenheit stammen aus `RARITY`.

const ItemTable = preload("res://scripts/data/items.gd")
const ClassTable = preload("res://scripts/data/classes.gd")
const StatusTable = preload("res://scripts/data/status.gd")

const MOD_NAMES := {"str": "Stärke", "agi": "Geschick", "int": "Intellekt", "vit": "Zähigkeit", "armor": "Rüstung", "hp": "Lebenspunkte", "acc": "Trefferchance", "dodge": "Ausweichen", "crit": "Krit.-Chance", "dmg": "Schaden"}
const CAT_NAMES := {"melee": "Nahkampfwaffe", "ranged": "Schusswaffe", "focus": "Hack-Gerät", "shield": "Schild", "armor": "Rüstung", "trinket": "Zubehör", "consumable": "Verbrauchsgut", "junk": "Handelsware", "quest": "Questgegenstand", "gold": "Währung"}


static func rarity_color(it: Dictionary) -> Color:
	return Color(String(ItemTable.RARITY[int(it.get("rarity", 0))]["color"]))


static func _esc(s: Variant) -> String:
	return UiStyle.escape_bbcode(str(s))


static func _num(v: float) -> String:
	return str(snappedf(v, 0.1)).trim_suffix(".0")


static func _delta(d: float) -> String:
	if d > 0.05:
		return " [color=%s]▲ +%s[/color]" % [UiStyle.GOOD, _num(d)]
	if d < -0.05:
		return " [color=%s]▼ %s[/color]" % [UiStyle.BAD, _num(d)]
	return ""


## Tooltip eines Gegenstands; `cmp` = aktuell angelegter Gegenstand desselben Slots, `price` ≥ 0 zeigt den Kaufpreis.
static func item_tip(it: Dictionary, cmp: Variant = null, price: int = -1) -> String:
	var rar: Dictionary = ItemTable.RARITY[int(it.get("rarity", 0))]
	var lines: Array[String] = []
	lines.append("[color=%s][b]%s[/b][/color]" % [rar["color"], _esc(it["name"])])
	var sub: Array[String] = []
	var cat := String(CAT_NAMES.get(it.get("cat", ""), ""))
	if cat != "":
		sub.append(cat)
	if it.get("slot") != null:
		sub.append(String(ItemTable.SLOT_NAMES[it["slot"]]))
	if int(it.get("rarity", 0)) > 0:
		sub.append(String(rar["name"]))
	lines.append("[color=%s]%s[/color]" % [UiStyle.MUTED.to_html(false), " · ".join(sub)])
	var plus := float(it.get("plus", 0))
	if it.has("dmg") and it["dmg"] != null:
		var dm: Array = it["dmg"]
		var avg := (float(dm[0]) + float(dm[1])) / 2.0 + plus
		var d := 0.0
		if cmp is Dictionary and cmp.get("dmg") != null:
			var cd: Array = cmp["dmg"]
			d = avg - ((float(cd[0]) + float(cd[1])) / 2.0 + float(cmp.get("plus", 0)))
		var line := "Schaden [b]%d–%d[/b]%s" % [int(dm[0] + plus), int(dm[1] + plus), _delta(d)]
		if int(it.get("range", 1)) > 1:
			line += " · Reichweite %d" % int(it["range"])
		if it.get("element") == "elektro":
			line += " · [color=#7fe8ff]Elektro[/color]"
		lines.append(line)
	if it.get("armor", 0):
		var d2 := 0.0
		if cmp is Dictionary:
			d2 = (float(it["armor"]) + plus) - (float(cmp.get("armor", 0)) + float(cmp.get("plus", 0)))
		lines.append("Rüstung [b]%d[/b]%s" % [int(float(it["armor"]) + plus), _delta(d2)])
	var mods: Dictionary = it.get("mods", {})
	for k: String in mods:
		if mods[k]:
			lines.append("[color=%s]+%s %s[/color]" % [UiStyle.GOOD, str(mods[k]), MOD_NAMES.get(k, k)])
	var base: Dictionary = ItemTable.BASES.get(it.get("base", ""), {})
	if base.has("use"):
		lines.append("[color=#a8c8ff]Benutzen: %s[/color]" % _esc(it.get("desc", "")))
	elif it.get("desc", "") != "":
		lines.append("[color=%s]„%s“[/color]" % [UiStyle.MUTED.to_html(false), _esc(it["desc"])])
	if int(it.get("qty", 1)) > 1:
		lines.append("Anzahl: %d" % int(it["qty"]))
	if price >= 0:
		lines.append("[color=#ffd24a]%d Schrauben[/color]" % price)
	elif it.get("value", 0):
		lines.append("[color=#ffd24a]Wert %d[/color]" % int(it["value"]))
	return "\n".join(lines)


## Klickhinweis unter dem Rucksack-Tooltip.
static func item_click_hint(it: Dictionary) -> String:
	var base: Dictionary = ItemTable.BASES.get(it.get("base", ""), {})
	var action := ""
	if it.get("slot") != null:
		action = "Klick: ausrüsten"
	elif base.has("use") and base["use"].has("throw"):
		action = "Klick: werfen"
	elif base.has("use"):
		action = "Klick: benutzen"
	return "[color=%s]%s%sRechtsklick: ablegen[/color]" % [UiStyle.MUTED.to_html(false), action, " · " if action != "" else ""]


static func status_tip(status_id: String, turns: int) -> String:
	var d: Dictionary = StatusTable.STATUS[status_id]
	return "[color=%s][b]%s[/b][/color]\n%s\n[color=%s]noch %d Züge[/color]" % [d["color"], d["name"], _esc(d["desc"]), UiStyle.MUTED.to_html(false), turns]


## Tooltip einer Fertigkeit der Leiste. `check` = Ergebnis von `Skillbook.can_use_skill`.
static func skill_tip(d: Dictionary, cooldown: int, check: Dictionary, locked: bool) -> String:
	var sub := "Ab Stufe %d" % int(d["level"]) if locked else ("Lädt: %d Züge" % cooldown if cooldown > 0 else "Abklingzeit %d Züge" % int(d["cd"]))
	var rng: Variant = d.get("range")
	if rng != null and not (rng is int and rng == 1) and not (rng is float and rng == 1.0):
		sub += " · Reichweite %s" % ("Waffe" if str(rng) == "weapon" else str(rng))
	var out := "[b]%s[/b]\n[color=%s]%s[/color]\n%s" % [_esc(d["name"]), UiStyle.MUTED.to_html(false), sub, _esc(d["desc"])]
	if not check["ok"] and not locked and cooldown <= 0:
		out += "\n[color=%s]%s[/color]" % [UiStyle.WARN, _esc(check["reason"])]
	return out


static func plain_tip(title: String, desc: String) -> String:
	return "[b]%s[/b]\n%s" % [_esc(title), _esc(desc)]
