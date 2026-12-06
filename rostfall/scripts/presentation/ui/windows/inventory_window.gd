class_name InventoryWindow
extends GameWindow
## Rucksack und Ausrüstung (Panels.inventory in JS): 7 Ausrüstungsfelder, 32 Rucksackplätze, Vergleichs-Tooltips.
## Klick benutzt oder rüstet aus, Rechtsklick legt ab, Klick auf ein Ausrüstungsfeld legt ab. Werfbare Gegenstände
## melden `throw_requested` (der Zielmodus gehört der Eingabe).

const ItemTable = preload("res://scripts/data/items.gd")
const SLOT_GLYPH := {"weapon": "⚔", "offhand": "◐", "head": "◓", "body": "▣", "feet": "▾", "ring": "○", "amulet": "◇"}
const COLUMNS := 8

signal throw_requested(item: Dictionary)

var _game: Game
var _atlas: ArtAtlas
var _tip: TooltipLayer


func _init(game: Game, atlas: ArtAtlas, tip: TooltipLayer) -> void:
	super("inventory", "Rucksack & Ausrüstung")
	_game = game
	_atlas = atlas
	_tip = tip
	min_width = 760.0


func refresh() -> void:
	_tip.hide_tip()
	clear_body()
	var p := _game.player
	var row := HBoxContainer.new()
	row.add_theme_constant_override("separation", 16)
	body.add_child(row)
	row.add_child(_equipment_column(p))
	row.add_child(_bag_column(p))


func _equipment_column(p: Player) -> Control:
	var col := VBoxContainer.new()
	col.add_theme_constant_override("separation", 8)
	var grid := GridContainer.new()
	grid.columns = 2
	grid.add_theme_constant_override("h_separation", 6)
	grid.add_theme_constant_override("v_separation", 6)
	for slot in PlayerStats.SLOTS:
		var it: Variant = p.equipment.get(slot)
		var cell := _cell(it)
		var label := UiStyle.label(String(ItemTable.SLOT_NAMES[slot]), UiStyle.MUTED, 12)
		var holder := VBoxContainer.new()
		holder.add_child(cell)
		holder.add_child(label)
		if it == null:
			var glyph := UiStyle.label(SLOT_GLYPH[slot], UiStyle.BORDER_HI, 24)
			glyph.set_anchors_preset(Control.PRESET_CENTER)
			glyph.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
			cell.add_child(glyph)
			_tip.attach(cell, func() -> String: return ItemText.plain_tip(ItemTable.SLOT_NAMES[slot], "Leer"))
		else:
			_tip.attach(cell, func() -> String: return ItemText.item_tip(it))
			cell.gui_input.connect(func(e: InputEvent) -> void:
				if _is_press(e, MOUSE_BUTTON_LEFT):
					_game.unequip(slot)
					refresh())
		grid.add_child(holder)
	col.add_child(grid)
	var stats := GridContainer.new()
	stats.columns = 2
	for pair: Array in [["Lebenspunkte", "%d/%d" % [ceili(p.hp), p.max_hp]], ["Rüstung", str(p.armor)], ["Schaden", "%d–%d" % [roundi(p.dmg[0]), roundi(p.dmg[1])]], ["Treffer", "%d %%" % roundi(p.acc)], ["Ausweichen", "%d %%" % p.dodge], ["Krit.", "%d %%" % roundi(p.crit)]]:
		stats.add_child(UiStyle.label(pair[0], UiStyle.MUTED, 14))
		var v := UiStyle.label(pair[1], UiStyle.TEXT, 14)
		v.horizontal_alignment = HORIZONTAL_ALIGNMENT_RIGHT
		v.size_flags_horizontal = Control.SIZE_EXPAND_FILL
		stats.add_child(v)
	col.add_child(stats)
	col.add_child(UiStyle.label("%d Schrauben" % p.gold, UiStyle.GOLD, 16))
	return col


func _bag_column(p: Player) -> Control:
	var col := VBoxContainer.new()
	var grid := GridContainer.new()
	grid.columns = COLUMNS
	grid.add_theme_constant_override("h_separation", 4)
	grid.add_theme_constant_override("v_separation", 4)
	for i in Loot.INV_CAP:
		if i >= p.inventory.size():
			grid.add_child(_cell(null))
			continue
		var it: Dictionary = p.inventory[i]
		var cell := _cell(it)
		var cmp: Variant = p.equipment.get(it["slot"]) if it.get("slot") != null else null
		_tip.attach(cell, func() -> String: return ItemText.item_tip(it, cmp) + "\n" + ItemText.item_click_hint(it))
		cell.gui_input.connect(func(e: InputEvent) -> void: _on_cell_input(e, it))
		grid.add_child(cell)
	col.add_child(grid)
	col.add_child(UiStyle.label("%d/%d Plätze · Klick benutzt oder rüstet aus · Rechtsklick legt ab" % [p.inventory.size(), Loot.INV_CAP], UiStyle.MUTED, 12))
	return col


func _cell(it: Variant) -> Control:
	var cell := PanelContainer.new()
	var edge := UiStyle.BORDER
	if it != null:
		edge = ItemText.rarity_color(it)
	cell.add_theme_stylebox_override("panel", UiStyle.box(UiStyle.BG_SOFT, edge, 2, 1, 2))
	cell.custom_minimum_size = Vector2(44, 44)
	if it != null:
		var tex := _atlas.item_icon(String(it.get("icon", "scrap")))
		if tex != null:
			cell.add_child(UiStyle.icon(tex, 40))
		if int(it.get("qty", 1)) > 1:
			var q := UiStyle.label(str(int(it["qty"])), UiStyle.TEXT, 12)
			q.size_flags_horizontal = Control.SIZE_SHRINK_END
			q.size_flags_vertical = Control.SIZE_SHRINK_END
			cell.add_child(q)
	return cell


static func _is_press(e: InputEvent, button: MouseButton) -> bool:
	return e is InputEventMouseButton and e.pressed and e.button_index == button


func _on_cell_input(e: InputEvent, it: Dictionary) -> void:
	if _is_press(e, MOUSE_BUTTON_LEFT):
		var base: Dictionary = ItemTable.BASES[it["base"]]
		if base.has("use") and base["use"].has("throw"):
			throw_requested.emit(it)
			return
		_game.use_item(it["uid"])
		refresh()
	elif _is_press(e, MOUSE_BUTTON_RIGHT):
		if it.get("cat") == "quest":
			_game.log_text("Questgegenstände behältst du besser.", "warn")
			return
		_game.drop_item(it["uid"])
		refresh()
