class_name MenuWindow
extends GameWindow
## Pause-Menü (Screens.menu in JS): Speichern, Laden, Export-Code, Steuerungshilfe, Titel; Unterseite „Einstellungen“ mit Grafik (Anzeige, Fenstergröße, Oberflächengröße, Weltzoom, VSync, weniger Effekte) und Ton.

const HELP := "[b]Bewegung[/b] WASD / Pfeile, Diagonalen Q E Z C (Ziffernblock geht auch) · Klick: hinlaufen / angreifen\n[b]Aktionen[/b] 1–6 Fertigkeiten · F/Enter Interagieren (Treppe, Terminal, NPC) · Leertaste Warten · R Rasten · X Auto-Erkunden · H Schnellheilung\n[b]Fenster[/b] I Rucksack · K Charakter · J Aufgaben · Esc Menü/Abbrechen\n[b]Fair gespielt[/b] Rote Felder zeigen Angriffe an, die im nächsten Zug einschlagen. Trefferchancen siehst du, wenn du mit der Maus über Gegner fährst."

const ONOFF: Array[String] = ["Aus", "An"]

signal options_changed(options: Dictionary)
signal load_requested
signal title_requested

var _store: Store
var _note := ""
var _show_help := false
var _page := "main"  # "main" | "settings"
var _export_code := ""
var _options: Dictionary


func _init(store: Store) -> void:
	super("menu", "Pause")
	_store = store
	_options = store.options()
	min_width = 480.0


## Hinweiszeile im Menü (z. B. Ladefehler).
func set_note(text: String) -> void:
	_note = text
	refresh()


func refresh() -> void:
	clear_body()
	if _page == "settings":
		_build_settings()
	else:
		_build_main()
	if _note != "":
		body.add_child(UiStyle.label(_note, Color("#a8c8ff"), 15))


func _build_main() -> void:
	var cont := UiStyle.button("Weiter", false, true)
	cont.pressed.connect(func() -> void: close_requested.emit())
	body.add_child(cont)
	var save := UiStyle.button("Speichern")
	save.pressed.connect(func() -> void:
		_note = "Gespeichert." if _store.save() else "Speichern ist nicht möglich – nutze den Code."
		refresh())
	body.add_child(save)
	var load_button := UiStyle.button("Letzten Stand laden")
	load_button.disabled = not _store.has_save()
	load_button.pressed.connect(func() -> void: load_requested.emit())
	body.add_child(load_button)
	var export := UiStyle.button("Spielstand-Code zeigen")
	export.pressed.connect(func() -> void:
		_export_code = _store.export_code()
		refresh())
	body.add_child(export)
	var settings := UiStyle.button("Einstellungen (Grafik, Ton)")
	settings.pressed.connect(func() -> void: _goto("settings"))
	body.add_child(settings)
	var help := UiStyle.button("Steuerung")
	help.pressed.connect(func() -> void:
		_show_help = not _show_help
		refresh())
	body.add_child(help)
	var title := UiStyle.button("Zum Titelbildschirm")
	title.pressed.connect(func() -> void: title_requested.emit())
	body.add_child(title)
	if _export_code != "":
		var box := TextEdit.new()
		box.text = _export_code
		box.editable = false
		box.custom_minimum_size = Vector2(440, 90)
		box.wrap_mode = TextEdit.LINE_WRAPPING_BOUNDARY
		body.add_child(box)
		body.add_child(UiStyle.label("Code kopieren und sicher aufbewahren.", UiStyle.MUTED, 12))
	if _show_help:
		body.add_child(UiStyle.rich(HELP, 14, 440.0))


func _build_settings() -> void:
	body.add_child(_heading("Grafik"))
	body.add_child(_choice("Anzeige", "display", DisplaySettings.DISPLAY_NAMES))
	if int(_options["display"]) == 0:
		var sizes: Array[String] = []
		for v in DisplaySettings.WINDOW_SIZES:
			sizes.append("%d×%d" % [v.x, v.y])
		body.add_child(_choice("Fenstergröße", "resolution", sizes))
	body.add_child(_choice("Oberfläche", "ui_size", DisplaySettings.UI_SIZE_NAMES))
	body.add_child(_choice("Weltzoom", "zoom", DisplaySettings.ZOOM_NAMES))
	body.add_child(_choice("VSync", "vsync", ONOFF))
	body.add_child(_choice("Wenig Effekte", "reduced", ONOFF))
	body.add_child(_heading("Ton"))
	body.add_child(_slider("Effekte", "sfx"))
	body.add_child(_slider("Musik", "music"))
	body.add_child(_choice("Ton", "mute", ["An", "Aus"]))  # Index 1 = mute an
	var back := UiStyle.button("Zurück", false, true)
	back.pressed.connect(func() -> void: _goto("main"))
	body.add_child(back)


func _goto(page: String) -> void:
	_page = page
	_note = ""
	refresh()


func _heading(text: String) -> Control:
	return UiStyle.label(text, UiStyle.GOLD, 18)


## Auswahlreihe: Beschriftung links, rechts eine Gruppe umschaltbarer Knöpfe, genau einer ist gewählt.
## Int-Optionen speichern den Index; Bool-Optionen: Index 1 = true.
func _choice(caption: String, key: String, names: Array[String]) -> Control:
	var row := HBoxContainer.new()
	row.add_theme_constant_override("separation", 4)
	var l := UiStyle.label(caption, UiStyle.TEXT, 16)
	l.custom_minimum_size.x = 120
	row.add_child(l)
	var current := int(_options[key])
	if _options[key] is bool:
		current = int(bool(_options[key]))
	var group := ButtonGroup.new()
	for i in names.size():
		var b := UiStyle.button(names[i])
		b.toggle_mode = true
		b.button_group = group
		b.button_pressed = i == current
		b.size_flags_horizontal = Control.SIZE_EXPAND_FILL
		b.add_theme_stylebox_override("pressed", UiStyle.box(Color("#2a2410"), UiStyle.GOLD, 2, 1, 8))
		b.add_theme_color_override("font_pressed_color", UiStyle.GOLD)
		b.pressed.connect(func() -> void:
			_set_option(key, i == 1 if _options[key] is bool else i)
			if key == "display":
				refresh())
		row.add_child(b)
	return row


func _slider(caption: String, key: String) -> Control:
	var row := HBoxContainer.new()
	var l := UiStyle.label(caption, UiStyle.TEXT, 16)
	l.custom_minimum_size.x = 120
	row.add_child(l)
	var s := HSlider.new()
	s.min_value = 0
	s.max_value = 100
	s.value = roundf(float(_options[key]) * 100.0)
	s.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	s.custom_minimum_size.x = 240
	s.focus_mode = Control.FOCUS_NONE
	s.value_changed.connect(func(v: float) -> void: _set_option(key, v / 100.0))
	row.add_child(s)
	return row


func _set_option(key: String, value: Variant) -> void:
	_options[key] = value
	_store.save_options(_options)
	options_changed.emit(_options.duplicate())
