class_name HoverText
extends RefCounted
## Tooltip für das Feld unter dem Mauszeiger (Input.hoverInfo in JS). Fairness-Regel: Gegner zeigen die Trefferchance und
## angekündigte Angriffe als Warnung. Rein lesend.

const EnemyTable = preload("res://scripts/data/enemies.gd")
const StatusTable = preload("res://scripts/data/status.gd")
const TileTable = preload("res://scripts/data/tiles.gd")


## BBCode für das Feld oder "" ohne Inhalt.
static func for_tile(game: Game, x: int, y: int) -> String:
	var d: Variant = game.describe_tile(x, y)
	if d == null:
		return ""
	var lines: Array[String] = []
	var a: Actor = d.get("actor")
	if a != null and a.kind == "enemy":
		lines.append_array(_enemy_lines(game.player, a))
	elif a != null and a.kind == "npc":
		lines.append("[color=%s][b]%s[/b][/color]\n[color=%s]Klick: ansprechen[/color]" % [a.color if a.color != "" else "#ffffff", UiStyle.escape_bbcode(a.name), UiStyle.MUTED.to_html(false)])
	elif a != null and a.kind == "player":
		lines.append("[b]%s[/b]\n[color=%s]Klick: interagieren[/color]" % [UiStyle.escape_bbcode(a.name), UiStyle.MUTED.to_html(false)])
	for g2: Dictionary in d.get("items", []):
		var it: Dictionary = g2["item"]
		lines.append("▪ %s%s" % [UiStyle.escape_bbcode(it["name"]), " ×%d" % int(it["qty"]) if int(it.get("qty", 1)) > 1 else ""])
	var prop: Variant = d.get("prop")
	if prop != null:
		var def: Dictionary = TileTable.PROP_DEFS[prop["type"]]
		var hint := " – Klick: benutzen" if def.has("interact") else (" – zerstörbar" if def.get("breakable", false) else "")
		lines.append("%s%s" % [UiStyle.escape_bbcode(def.get("name", prop["type"])), hint])
	if lines.is_empty():
		var st: Variant = game.level.stairs_at(x, y)
		if st != null:
			var text := "[b]%s[/b]" % UiStyle.escape_bbcode(st.get("label", "Treppe"))
			if st.get("recommend", 0):
				text += "\n[color=%s]Empfohlen: Stufe %d[/color]" % [UiStyle.MUTED.to_html(false), int(st["recommend"])]
			lines.append(text)
	return "\n".join(lines)


static func _enemy_lines(player: Player, a: Actor) -> Array[String]:
	var muted := UiStyle.MUTED.to_html(false)
	var out: Array[String] = []
	var ch := Combat.hit_chance(player, a)
	out.append("[color=#ff8a7a][b]%s[/b][/color] [color=%s]Stufe %d[/color]" % [UiStyle.escape_bbcode(a.name), muted, a.level])
	out.append("LP [b]%d/%d[/b] · Rüstung [b]%d[/b]" % [ceili(a.hp), a.max_hp, int(a.armor)])
	var tone := UiStyle.GOOD if ch >= 70 else (UiStyle.BAD if ch < 50 else "#d8dce6")
	out.append("Deine Trefferchance: [color=%s][b]%d %%[/b][/color]" % [tone, ch])
	if a.pending != null:
		out.append("[color=%s]⚠ Greift im nächsten Zug an – rote Felder meiden![/color]" % UiStyle.WARN)
	if a.state == "sleep":
		out.append("[color=%s]schläft[/color]" % muted)
	if not a.statuses.is_empty():
		var names: Array[String] = []
		for s: Dictionary in a.statuses:
			names.append("%s (%d)" % [StatusTable.STATUS[s["id"]]["name"], int(s["turns"])])
		out.append("[color=%s]%s[/color]" % [muted, ", ".join(names)])
	var tpl: Dictionary = EnemyTable.ENEMIES.get(a.tpl, {})
	if tpl.get("desc", "") != "":
		out.append("[color=%s]%s[/color]" % [muted, UiStyle.escape_bbcode(tpl["desc"])])
	return out
