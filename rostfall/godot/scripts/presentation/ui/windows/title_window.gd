class_name TitleWindow
extends GameWindow
## Titelbild mit Klassenwahl, Name, Schwierigkeit, Neues Spiel, Fortsetzen und Code-Import (Screens.title in JS).

const ClassTable = preload("res://scripts/data/classes.gd")
const DifficultyTable = preload("res://scripts/data/difficulties.gd")
const TAGS: Array[String] = ["Die Maschinen haben übernommen. Der Kaffee ist immer noch schlecht.", "Weltuntergang mit Humor. Rundenbasiert und fair.", "Hasta la vista, Kaffeemaschine.", "Taktik, Schrott und sarkastische Roboter."]

signal start_requested(class_id: String, hero_name: String, difficulty: String)
signal continue_requested
signal import_requested(code: String)

var _atlas: ArtAtlas
var _tip: TooltipLayer
var _has_save: bool
var _class_id := "brecher"
var _difficulty := "normal"
var _name_edit := LineEdit.new()
var _tag: String
var _import_open := false
var _import_edit := TextEdit.new()
var _message := ""


func _init(atlas: ArtAtlas, tip: TooltipLayer, has_save: bool, rng: RandomNumberGenerator) -> void:
	super("title", "", false)
	dismissable = false
	_atlas = atlas
	_tip = tip
	_has_save = has_save
	_tag = TAGS[rng.randi() % TAGS.size()]
	_name_edit.text = "Namenlos"
	_name_edit.max_length = 16
	_name_edit.custom_minimum_size = Vector2(200, 0)
	min_width = 860.0


## Fehlermeldung unter den Knöpfen (z. B. „Code ungültig“).
func show_message(text: String) -> void:
	_message = text
	refresh()


func refresh() -> void:
	_tip.hide_tip()
	for c in body.get_children():
		# Das Namensfeld bleibt erhalten, damit Klassen- und Schwierigkeitswechsel den Text nicht löschen.
		_detach_name_edit(c)
		body.remove_child(c)
		c.queue_free()
	var logo := UiStyle.label("ROSTFALL", UiStyle.GOLD, 56)
	logo.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	body.add_child(logo)
	var tag := UiStyle.label(_tag, UiStyle.MUTED, 16)
	tag.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	body.add_child(tag)
	var cards := HBoxContainer.new()
	cards.add_theme_constant_override("separation", 12)
	cards.alignment = BoxContainer.ALIGNMENT_CENTER
	for id: String in ClassTable.CLASSES:
		cards.add_child(_class_card(id))
	body.add_child(cards)
	body.add_child(_settings_row())
	body.add_child(_buttons())
	if _message != "":
		body.add_child(UiStyle.label(_message, Color(UiStyle.WARN), 15))
	var help := UiStyle.label("Steuerung: Maus oder WASD · 1–6 Fertigkeiten · F Interagieren · X Auto-Erkunden · Leertaste Warten", UiStyle.MUTED, 13)
	help.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	body.add_child(help)


func _detach_name_edit(root: Node) -> void:
	if _name_edit.get_parent() != null and (root == _name_edit.get_parent() or root.is_ancestor_of(_name_edit)):
		_name_edit.get_parent().remove_child(_name_edit)


func _class_card(id: String) -> Control:
	var c: Dictionary = ClassTable.CLASSES[id]
	var on := id == _class_id
	var card := PanelContainer.new()
	card.add_theme_stylebox_override("panel", UiStyle.box(UiStyle.BG_SOFT, Color(String(c["color"])) if on else UiStyle.BORDER, 3, 3 if on else 1, 10))
	card.custom_minimum_size = Vector2(260, 0)
	var col := VBoxContainer.new()
	col.add_theme_constant_override("separation", 4)
	var art := _atlas.actor("hero:%s" % id)
	var pic := UiStyle.icon(art["frames"]["idle0"], 96)
	pic.size_flags_horizontal = Control.SIZE_SHRINK_CENTER
	col.add_child(pic)
	var name_label := UiStyle.label(c["name"], Color(String(c["color"])), 22)
	name_label.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	col.add_child(name_label)
	var sub := UiStyle.label(c["title"], UiStyle.MUTED, 14)
	sub.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	col.add_child(sub)
	col.add_child(UiStyle.rich(UiStyle.escape_bbcode(c["blurb"]), 14, 240.0))
	card.add_child(col)
	card.mouse_filter = Control.MOUSE_FILTER_STOP
	card.gui_input.connect(func(e: InputEvent) -> void:
		if e is InputEventMouseButton and e.pressed and e.button_index == MOUSE_BUTTON_LEFT:
			_class_id = id
			refresh())
	return card


func _settings_row() -> Control:
	var row := HBoxContainer.new()
	row.alignment = BoxContainer.ALIGNMENT_CENTER
	row.add_theme_constant_override("separation", 12)
	row.add_child(UiStyle.label("Name", UiStyle.MUTED, 16))
	row.add_child(_name_edit)
	for id: String in DifficultyTable.DIFFICULTIES:
		var d: Dictionary = DifficultyTable.DIFFICULTIES[id]
		var b := UiStyle.button(d["name"], id == _difficulty)
		b.pressed.connect(func() -> void:
			_difficulty = id
			refresh())
		_tip.attach(b, func() -> String: return ItemText.plain_tip(d["name"], d["desc"]))
		row.add_child(b)
	return row


func _buttons() -> Control:
	var col := VBoxContainer.new()
	col.add_theme_constant_override("separation", 6)
	var row := HBoxContainer.new()
	row.alignment = BoxContainer.ALIGNMENT_CENTER
	row.add_theme_constant_override("separation", 10)
	var start := UiStyle.button("Neues Spiel", true, true)
	start.pressed.connect(func() -> void: start_requested.emit(_class_id, _hero_name(), _difficulty))
	row.add_child(start)
	if _has_save:
		var cont := UiStyle.button("Fortsetzen", false, true)
		cont.pressed.connect(func() -> void: continue_requested.emit())
		row.add_child(cont)
	var imp := UiStyle.button("Code einlesen")
	imp.pressed.connect(func() -> void:
		_import_open = not _import_open
		refresh())
	row.add_child(imp)
	col.add_child(row)
	if _import_open:
		_import_edit.placeholder_text = "Spielstand-Code hier einfügen"
		_import_edit.custom_minimum_size = Vector2(700, 80)
		_import_edit.wrap_mode = TextEdit.LINE_WRAPPING_BOUNDARY
		if _import_edit.get_parent() != null:
			_import_edit.get_parent().remove_child(_import_edit)
		col.add_child(_import_edit)
		var load_button := UiStyle.button("Laden")
		load_button.pressed.connect(func() -> void: import_requested.emit(_import_edit.text))
		col.add_child(load_button)
	return col


func _hero_name() -> String:
	var n := _name_edit.text.strip_edges().substr(0, 16)
	return n if n != "" else "Namenlos"
