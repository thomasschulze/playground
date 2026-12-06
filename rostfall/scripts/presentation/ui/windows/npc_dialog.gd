class_name NpcDialog
extends GameWindow
## Gesprächsfenster aller NPCs (Dialogs in JS): Begrüßung, Quests und der Dienst der Rolle (Händler, Schmied, Heiler, Wirt).
## Alle Befehle gehen an `Services` bzw. `QuestLog`; das Fenster baut sich nach jeder Aktion neu auf.

const QuestTable = preload("res://scripts/data/quests.gd")
const ItemTable = preload("res://scripts/data/items.gd")

## Begrüßungen der NPCs – bewusst bissig, zufällig gewählt.
const GREET := {
	"brandt": ["„Wegtreten? Nein. Erst zuhören. Dann wegtreten.“", "„Noch am Leben? Die Wettquote war schlechter.“", "„Neues vom Frontabschnitt? Ich nehme auch Gerüchte. Und Kaffee.“"],
	"loetzinn": ["„Fass nichts an. Außer es ist dein Geld.“", "„Ich habe heute erst zwei Dinge explodieren lassen. Ein Rekord an Zurückhaltung.“", "„Schweißen heilt alles. Fast. Meistens. Gelegentlich.“"],
	"doc": ["„Nicht bewegen. Ich habe noch nie jemanden mit Absicht verloren.“", "„Dir fehlt nichts. Außer Vernunft. Dafür gibt es keine Salbe.“", "„Der Nächste, bitte. Und bitte blutet in die Eimer.“"],
	"schorsch": ["„Alles Qualitätsware. Qualität im Sinne von: Es ist noch da.“", "„Kauf, was du brauchst. Verkauf, was du hast. Frag nicht, woher es kommt.“", "„Preise sind Verhandlungssache. Meine Verhandlungsbereitschaft ist es nicht.“"],
	"heinz": ["„Schlafplatz oder Suppe? Die Suppe ist wach, der Schlafplatz nicht.“", "„Hier trinkt niemand. Aber ich schenke gern ein. Wasser. Gefiltert. Zweimal.“", "„Neues aus der Welt? Nein? Dann halt Eintopf.“"],
	"toastbot": ["„Guten Tag. Ich röste. Also bin ich. Ungefähr.“", "„Ich habe heute 0 Scheiben geröstet. Es war ein guter Tag.“"],
}

var _game: Game
var _services: Services
var _store: Store
var _atlas: ArtAtlas
var _tip: TooltipLayer
var _npc_id: String
var _tab := "buy"
var _greet := ""
var _note := ""
var _export_code := ""


func _init(game: Game, services: Services, store: Store, atlas: ArtAtlas, tip: TooltipLayer, npc_id: String, rng: RandomNumberGenerator) -> void:
	super("dialog")
	_game = game
	_services = services
	_store = store
	_atlas = atlas
	_tip = tip
	_npc_id = npc_id
	var lines: Array = GREET.get(npc_id, ["…"])
	_greet = lines[rng.randi() % lines.size()]
	min_width = 640.0


func refresh() -> void:
	_tip.hide_tip()
	clear_body()
	var npc: Dictionary = QuestTable.NPCS[_npc_id]
	set_title(npc["name"], Color(String(npc["color"])))
	var scroll := ScrollContainer.new()
	scroll.custom_minimum_size = Vector2(620, 380)
	scroll.horizontal_scroll_mode = ScrollContainer.SCROLL_MODE_DISABLED
	body.add_child(scroll)
	var col := VBoxContainer.new()
	col.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	col.add_theme_constant_override("separation", 10)
	scroll.add_child(col)
	col.add_child(UiStyle.rich("[i]%s[/i]" % UiStyle.escape_bbcode(_greet), 16, 600.0))
	if _note != "":
		col.add_child(UiStyle.rich("[color=#a8c8ff]%s[/color]" % UiStyle.escape_bbcode(_note), 15, 600.0))
	for id: String in QuestTable.QUESTS:
		if QuestTable.QUESTS[id]["giver"] == _npc_id:
			var block := _quest_block(id)
			if block != null:
				col.add_child(block)
				col.add_child(UiStyle.sep())
	match String(npc["role"]):
		"shop":
			col.add_child(_shop())
		"smith":
			col.add_child(_smith())
		"healer":
			col.add_child(_healer())
		"inn":
			col.add_child(_inn())
	body.add_child(UiStyle.label("%d Schrauben" % _game.player.gold, UiStyle.GOLD, 16))


# ------------------------------------------------------------------------------- Quests

func _reward_text(r: Dictionary) -> String:
	var parts: Array[String] = []
	if r.get("gold", 0):
		parts.append("%d Schrauben" % int(r["gold"]))
	if r.get("xp", 0):
		parts.append("%d EP" % int(r["xp"]))
	if r.get("gear", false):
		parts.append("Ausrüstung")
	if r.get("item") != null:
		parts.append("%d× Material" % int(r.get("qty", 1)))
	return " · ".join(parts)


func _quest_block(id: String) -> Control:
	var q: Dictionary = QuestTable.QUESTS[id]
	var ql := _game.quests
	var p := _game.player
	var st := ql.status(id)
	var col := VBoxContainer.new()
	col.add_theme_constant_override("separation", 4)
	var title := UiStyle.escape_bbcode(q["title"])
	if st == QuestLog.STATUS_READY:
		col.add_child(UiStyle.rich("[color=#ffd24a][b]%s[/b][/color] [color=#8b93a4]fertig[/color]\n[i]%s[/i]" % [title, UiStyle.escape_bbcode(q["done"])], 15, 600.0))
		var row := HBoxContainer.new()
		var turn_in := UiStyle.button("Belohnung abholen", true)
		turn_in.pressed.connect(func() -> void:
			ql.turn_in(id)
			refresh())
		row.add_child(turn_in)
		row.add_child(UiStyle.label("  " + _reward_text(q["reward"]), UiStyle.MUTED, 14))
		col.add_child(row)
	elif st == QuestLog.STATUS_ACTIVE:
		var lines: Array[String] = ["[color=#ffd24a][b]%s[/b][/color] [color=#8b93a4]aktiv[/color]" % title, UiStyle.escape_bbcode(q["desc"])]
		var progress := ql.progress_of(id)
		var objectives: Array = q["objectives"]
		for i in objectives.size():
			lines.append("• %s: [b]%d/%d[/b]" % [UiStyle.escape_bbcode(objectives[i]["label"]), int(progress[i]), int(objectives[i]["count"])])
		col.add_child(UiStyle.rich("\n".join(lines), 15, 600.0))
	elif ql.available(id):
		if q.get("minLevel", 0) and p.level < int(q["minLevel"]):
			col.add_child(UiStyle.rich("[color=#ffd24a][b]%s[/b][/color] [color=#8b93a4]ab Stufe %d[/color]\n[color=#8b93a4]Komm wieder, wenn du ein bisschen mehr Schrott hinter dir hast.[/color]" % [title, int(q["minLevel"])], 15, 600.0))
		else:
			col.add_child(UiStyle.rich("[color=#ffd24a][b]%s[/b][/color] [color=#8b93a4]neu[/color]\n[i]%s[/i]\n%s" % [title, UiStyle.escape_bbcode(q["intro"]), UiStyle.escape_bbcode(q["desc"])], 15, 600.0))
			var row2 := HBoxContainer.new()
			var accept := UiStyle.button("Annehmen")
			accept.pressed.connect(func() -> void:
				ql.accept(id)
				_note = ""
				refresh())
			row2.add_child(accept)
			row2.add_child(UiStyle.label("  " + _reward_text(q["reward"]), UiStyle.MUTED, 14))
			col.add_child(row2)
	else:
		return null
	return col


# ------------------------------------------------------------------------------- Händler

func _item_row(it: Dictionary, price_text: String, poor: bool, tip_text: String, on_click: Callable) -> Control:
	var row := PanelContainer.new()
	row.add_theme_stylebox_override("panel", UiStyle.box(UiStyle.BG_SOFT, UiStyle.BORDER, 2, 1, 3))
	var line := HBoxContainer.new()
	line.add_theme_constant_override("separation", 8)
	var tex := _atlas.item_icon(String(it.get("icon", "scrap")))
	if tex != null:
		line.add_child(UiStyle.icon(tex, 32))
	var name_label := UiStyle.label("%s%s" % [it["name"], " ×%d" % int(it["qty"]) if _tab == "sell" and int(it.get("qty", 1)) > 1 else ""], ItemText.rarity_color(it), 15)
	name_label.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	line.add_child(name_label)
	line.add_child(UiStyle.label(price_text, UiStyle.BAD if poor else UiStyle.GOLD, 15))
	row.add_child(line)
	row.modulate = Color(1, 1, 1, 0.6) if poor else Color.WHITE
	_tip.attach(row, func() -> String: return tip_text)
	row.gui_input.connect(func(e: InputEvent) -> void:
		if e is InputEventMouseButton and e.pressed and e.button_index == MOUSE_BUTTON_LEFT:
			on_click.call(e.shift_pressed))
	return row


func _shop() -> Control:
	var p := _game.player
	var col := VBoxContainer.new()
	col.add_theme_constant_override("separation", 4)
	var tabs := HBoxContainer.new()
	for t: Array in [["buy", "Kaufen"], ["sell", "Verkaufen"]]:
		var b := UiStyle.button(t[1], _tab == t[0])
		b.pressed.connect(func() -> void:
			_tab = t[0]
			refresh())
		tabs.add_child(b)
	col.add_child(tabs)
	if _tab == "buy":
		var stock := _services.stock()
		var all: Array = []
		all.append_array(stock["consumables"])
		all.append_array(stock["gear"])
		for it: Dictionary in all:
			var price := Services.buy_price(it)
			var cmp: Variant = p.equipment.get(it["slot"]) if it.get("slot") != null else null
			col.add_child(_item_row(it, str(price), p.gold < price, ItemText.item_tip(it, cmp, price), func(_shift: bool) -> void:
				_services.buy(it["uid"])
				refresh()))
	else:
		var any := false
		for it: Dictionary in p.inventory:
			if it.get("cat") == "quest":
				continue
			any = true
			var price := Services.sell_price(it)
			col.add_child(_item_row(it, str(price), false, ItemText.item_tip(it, null, price), func(shift: bool) -> void:
				_services.sell(it["uid"], int(it.get("qty", 1)) if shift else 1)
				refresh()))
		if not any:
			col.add_child(UiStyle.rich("[color=#8b93a4]Nichts zu verkaufen. Außer Würde, aber die nimmt Schorsch nicht.[/color]", 15, 600.0))
	col.add_child(UiStyle.label("Klick verkauft einen Stapel-Eintrag (Umschalt: alle)." if _tab == "sell" else "Klick kauft den Gegenstand.", UiStyle.MUTED, 12))
	return col


# ------------------------------------------------------------------------------- Schmied, Heiler, Wirt

func _smith() -> Control:
	var p := _game.player
	var col := VBoxContainer.new()
	col.add_theme_constant_override("separation", 4)
	col.add_child(UiStyle.label("Aufrüsten (+1 Schaden bzw. Rüstung)", UiStyle.GOLD, 16))
	var any := false
	for slot in PlayerStats.SLOTS:
		var it: Variant = p.equipment.get(slot)
		if it == null or not (it.get("dmg") != null or it.get("armor", 0)):
			continue
		any = true
		var maxed := int(it.get("plus", 0)) >= Services.MAX_PLUS
		var cost := Services.upgrade_cost(it)
		col.add_child(_item_row(it, "Max." if maxed else "+1 für %d" % cost, not maxed and p.gold < cost, ItemText.item_tip(it), func(_shift: bool) -> void:
			_services.upgrade(slot)
			refresh()))
	if not any:
		col.add_child(UiStyle.rich("[color=#8b93a4]Du trägst nichts Aufrüstbares. Lötzinn: „Nackt schweiße ich nicht.“[/color]", 15, 600.0))
	return col


func _healer() -> Control:
	var col := VBoxContainer.new()
	var cost := Services.heal_cost(_game.player)
	col.add_child(UiStyle.label("Behandlung", UiStyle.GOLD, 16))
	col.add_child(UiStyle.rich("Kostet %d Schrauben." % cost if cost > 0 else "Für Anfänger kostenlos (bis Stufe 3). Danach nicht mehr – Doc muss auch essen.", 15, 600.0))
	var b := UiStyle.button("Zusammenflicken", true)
	b.pressed.connect(func() -> void:
		_services.heal()
		refresh())
	col.add_child(b)
	return col


func _inn() -> Control:
	var col := VBoxContainer.new()
	col.add_theme_constant_override("separation", 6)
	col.add_child(UiStyle.label("Pritsche & Gästebuch", UiStyle.GOLD, 16))
	col.add_child(UiStyle.rich("Volle LP, Abklingzeiten zurückgesetzt, Spielstand gesichert.", 15, 600.0))
	var row := HBoxContainer.new()
	var sleep := UiStyle.button("Schlafen & Speichern", true)
	sleep.pressed.connect(func() -> void:
		_services.rest()
		_note = "Du fühlst dich erholt. Der Spielstand ist gesichert."
		refresh())
	var export := UiStyle.button("Spielstand als Code zeigen")
	export.pressed.connect(func() -> void:
		_export_code = _store.export_code()
		refresh())
	row.add_child(sleep)
	row.add_child(export)
	col.add_child(row)
	if _export_code != "":
		var box := TextEdit.new()
		box.text = _export_code
		box.editable = false
		box.custom_minimum_size = Vector2(580, 90)
		box.wrap_mode = TextEdit.LINE_WRAPPING_BOUNDARY
		col.add_child(box)
		col.add_child(UiStyle.label("Kopiere den Code und bewahre ihn sicher auf – im Menü (Esc) kannst du ihn wieder einlesen.", UiStyle.MUTED, 12))
	return col
