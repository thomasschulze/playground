class_name Hotbar
extends HBoxContainer
## Fertigkeitsleiste 1–6 mit Abklingzeit-Zähler und Sperranzeige, daneben Schnellheilung, Rasten, Auto-Erkunden (Hud.drawHotbar).
## Baut sich nur neu auf, wenn sich Abklingzeiten, Nutzbarkeit, Stufe, Heilmittel, Zielmodus oder Waffenkategorie ändern.

const ClassTable = preload("res://scripts/data/classes.gd")
const SkillTable = preload("res://scripts/data/skills.gd")
const ItemTable = preload("res://scripts/data/items.gd")
const KEYS: Array[String] = ["1", "2", "3", "4", "5", "6"]

signal skill_pressed(skill_id: String)
signal action_pressed(action: String)

var _game: Game
var _atlas: ArtAtlas
var _tip: TooltipLayer
var _signature := ""
var _active_skill := ""


func _init(game: Game, atlas: ArtAtlas, tip: TooltipLayer) -> void:
	_game = game
	_atlas = atlas
	_tip = tip
	add_theme_constant_override("separation", 4)
	mouse_filter = Control.MOUSE_FILTER_IGNORE


## Skill, dessen Zielmodus gerade läuft (leer = keiner); hebt den Slot hervor.
func set_active_skill(skill_id: String) -> void:
	if skill_id != _active_skill:
		_active_skill = skill_id
		refresh()


func refresh() -> void:
	var p := _game.player
	if p == null:
		return
	var cls: Dictionary = ClassTable.CLASSES[p.class_id]
	var heal := 0
	for it: Dictionary in p.inventory:
		var base: Dictionary = ItemTable.BASES.get(it["base"], {})
		if base.has("use") and base["use"].has("heal"):
			heal += int(it["qty"])
	var sig_parts: Array = []
	for id: String in cls["skills"]:
		sig_parts.append([int(p.cooldowns.get(id, 0)), Skillbook.can_use_skill(_game, id)["ok"]])
	var sig := str([sig_parts, p.level, heal, _active_skill, p.weapon_cat])
	if sig == _signature:
		return
	_signature = sig
	for c in get_children():
		remove_child(c)
		c.queue_free()
	_tip.hide_tip()
	var skills: Array = cls["skills"]
	for i in skills.size():
		add_child(_skill_slot(skills[i], KEYS[i], p))
	add_child(VSeparator.new())
	add_child(_util_slot("heal", "H", _atlas.item_icon("nanogel"), "", ItemText.plain_tip("Schnell heilen", "Nutzt das passendste Heilmittel aus dem Rucksack."), str(heal)))
	add_child(_util_slot("rest", "R", null, "z", ItemText.plain_tip("Rasten (R)", "Wartet und regeneriert bis 70 % LP – nur ohne Gegner in Sicht.")))
	add_child(_util_slot("explore", "X", null, "⌖", ItemText.plain_tip("Auto-Erkunden (X)", "Läuft zu unerforschten Bereichen und Beute. Stoppt bei Gegnern.")))


func _slot_box(active: bool, dim: bool) -> PanelContainer:
	var slot := PanelContainer.new()
	slot.custom_minimum_size = Vector2(52, 52)
	slot.add_theme_stylebox_override("panel", UiStyle.box(UiStyle.BG_SOFT, UiStyle.GOLD if active else UiStyle.BORDER_HI, 3, 2 if active else 1, 3))
	slot.modulate = Color(1, 1, 1, 0.45) if dim else Color.WHITE
	return slot


func _key_label(slot: Control, key: String) -> void:
	var k := UiStyle.label(key, UiStyle.MUTED, 11)
	k.set_anchors_preset(Control.PRESET_TOP_LEFT)
	k.position = Vector2(3, 0)
	slot.add_child(k)


func _skill_slot(id: String, key: String, p: Player) -> Control:
	var d: Dictionary = SkillTable.SKILLS[id]
	var cd := int(p.cooldowns.get(id, 0))
	var check := Skillbook.can_use_skill(_game, id)
	var locked := p.level < int(d["level"])
	var slot := _slot_box(_active_skill == id, locked or (not check["ok"] and not locked))
	var tex := _atlas.skill_icon(String(d["icon"]))
	if tex != null:
		slot.add_child(UiStyle.icon(tex, 44))
	_key_label(slot, key)
	if cd > 0:
		slot.add_child(_corner_text(str(cd), UiStyle.HP_LOW))
	elif locked:
		slot.add_child(_corner_text(str(int(d["level"])), UiStyle.MUTED))
	_tip.attach(slot, func() -> String: return ItemText.skill_tip(d, cd, check, locked))
	slot.gui_input.connect(func(e: InputEvent) -> void:
		if e is InputEventMouseButton and e.pressed and e.button_index == MOUSE_BUTTON_LEFT:
			skill_pressed.emit(id))
	return slot


func _util_slot(action: String, key: String, tex: Texture2D, glyph: String, tip_text: String, count: String = "") -> Control:
	var slot := _slot_box(false, false)
	if tex != null:
		slot.add_child(UiStyle.icon(tex, 44))
	elif glyph != "":
		var g := UiStyle.label(glyph, UiStyle.TEXT, 26)
		g.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
		g.vertical_alignment = VERTICAL_ALIGNMENT_CENTER
		slot.add_child(g)
	_key_label(slot, key)
	if count != "":
		slot.add_child(_corner_text(count, UiStyle.TEXT))
	_tip.attach(slot, func() -> String: return tip_text)
	slot.gui_input.connect(func(e: InputEvent) -> void:
		if e is InputEventMouseButton and e.pressed and e.button_index == MOUSE_BUTTON_LEFT:
			action_pressed.emit(action))
	return slot


func _corner_text(text: String, color: Color) -> Label:
	var l := UiStyle.label(text, color, 14)
	l.size_flags_horizontal = Control.SIZE_SHRINK_END
	l.size_flags_vertical = Control.SIZE_SHRINK_END
	return l
