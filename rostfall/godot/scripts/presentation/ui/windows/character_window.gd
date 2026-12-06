class_name CharacterWindow
extends GameWindow
## Charakterblatt (Panels.character in JS): Attribute mit Punktevergabe, Werte, Abschusszähler und Fertigkeiten der Klasse.

const ClassTable = preload("res://scripts/data/classes.gd")
const SkillTable = preload("res://scripts/data/skills.gd")
const EnemyTable = preload("res://scripts/data/enemies.gd")

var _game: Game
var _atlas: ArtAtlas
var _tip: TooltipLayer


func _init(game: Game, atlas: ArtAtlas, tip: TooltipLayer) -> void:
	super("character")
	_game = game
	_atlas = atlas
	_tip = tip
	min_width = 780.0


func refresh() -> void:
	_tip.hide_tip()
	clear_body()
	var p := _game.player
	var cls: Dictionary = ClassTable.CLASSES[p.class_id]
	set_title("%s   Stufe %d %s · %s" % [p.name, p.level, cls["name"], cls["title"]])
	var row := HBoxContainer.new()
	row.add_theme_constant_override("separation", 20)
	body.add_child(row)
	row.add_child(_left(p, cls))
	row.add_child(_skills(p, cls))


func _left(p: Player, cls: Dictionary) -> Control:
	var col := VBoxContainer.new()
	col.custom_minimum_size.x = 340
	col.add_theme_constant_override("separation", 6)
	col.add_child(UiStyle.rich("[i]%s[/i]" % UiStyle.escape_bbcode(cls["blurb"]), 14, 340.0))
	var need := "–" if p.level >= Progression.MAX_LEVEL else str(Progression.xp_for_level(p.level))
	col.add_child(UiStyle.label("EP %d / %s" % [p.xp, need], UiStyle.XP, 14))
	var head := HBoxContainer.new()
	head.add_child(UiStyle.label("Attribute", UiStyle.GOLD, 16))
	if p.points > 0:
		head.add_child(UiStyle.label("   %d Punkte frei" % p.points, Color(UiStyle.GOOD), 14))
	col.add_child(head)
	for k in ["str", "agi", "int", "vit"]:
		var line := HBoxContainer.new()
		var name_label := UiStyle.label(ClassTable.STAT_NAMES[k], UiStyle.TEXT, 15)
		name_label.size_flags_horizontal = Control.SIZE_EXPAND_FILL
		line.add_child(name_label)
		line.add_child(UiStyle.label(str(roundi(p.totals[k])), UiStyle.TEXT, 15))
		if p.points > 0:
			var plus := UiStyle.button("+")
			plus.pressed.connect(func() -> void:
				if _game.spend_point(k):
					refresh())
			line.add_child(plus)
		_tip.attach(line, func() -> String: return ItemText.plain_tip(ClassTable.STAT_NAMES[k], ClassTable.STAT_HINTS[k]))
		col.add_child(line)
	col.add_child(UiStyle.label("Werte", UiStyle.GOLD, 16))
	var stats := GridContainer.new()
	stats.columns = 2
	stats.add_theme_constant_override("h_separation", 16)
	for pair: Array in [["Lebenspunkte", str(p.max_hp)], ["Rüstung", str(p.armor)], ["Waffenschaden", "%d–%d" % [roundi(p.dmg[0]), roundi(p.dmg[1])]], ["Hack-Schaden", "%d–%d" % [roundi(p.spell[0]), roundi(p.spell[1])]], ["Trefferwert", str(roundi(p.acc))], ["Ausweichen", str(p.dodge)], ["Krit. Chance", "%d %%" % roundi(p.crit)], ["Reichweite", str(p.range)]]:
		stats.add_child(UiStyle.label(pair[0], UiStyle.MUTED, 14))
		stats.add_child(UiStyle.label(pair[1], UiStyle.TEXT, 14))
	col.add_child(stats)
	col.add_child(UiStyle.label("Erlegt (%d)" % _game.stats["kills"], UiStyle.GOLD, 16))
	var kills: Array = p.kills.keys()
	kills.sort_custom(func(a: String, b: String) -> bool: return p.kills[a] > p.kills[b])
	var parts: Array[String] = []
	for k: String in kills.slice(0, 8):
		parts.append("%s %d" % [EnemyTable.ENEMIES.get(k, {}).get("name", k), int(p.kills[k])])
	col.add_child(UiStyle.rich(UiStyle.escape_bbcode(" · ".join(parts)) if not parts.is_empty() else "[color=#8b93a4]Noch nichts erlegt.[/color]", 14, 340.0))
	return col


func _skills(p: Player, cls: Dictionary) -> Control:
	var col := VBoxContainer.new()
	col.custom_minimum_size.x = 380
	col.add_theme_constant_override("separation", 8)
	col.add_child(UiStyle.label("Fertigkeiten", UiStyle.GOLD, 16))
	for id: String in cls["skills"]:
		var d: Dictionary = SkillTable.SKILLS[id]
		var locked := p.level < int(d["level"])
		var line := HBoxContainer.new()
		line.add_theme_constant_override("separation", 8)
		var tex := _atlas.skill_icon(String(d["icon"]))
		if tex != null:
			var ic := UiStyle.icon(tex, 32)
			ic.modulate = Color(1, 1, 1, 0.4) if locked else Color.WHITE
			line.add_child(ic)
		var sub := "ab Stufe %d" % int(d["level"]) if locked else "Abklingzeit %d" % int(d["cd"])
		var color := "#6a7080" if locked else "#d8dce6"
		line.add_child(UiStyle.rich("[color=%s][b]%s[/b] [color=#8b93a4]%s[/color]\n%s[/color]" % [color, UiStyle.escape_bbcode(d["name"]), sub, UiStyle.escape_bbcode(d["desc"])], 14, 330.0))
		col.add_child(line)
	return col
