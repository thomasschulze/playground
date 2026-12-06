class_name GameWindow
extends PanelContainer
## Basis aller Fenster und Bildschirme (Modal in JS): Titelzeile mit Schließen-Knopf, Inhaltsbereich `body`. Fenster dürfen
## Spielbefehle über Game/Services/QuestLog geben (Benutzen, Kaufen, Annehmen …); Moduswechsel, Spielstart, Laden und Speichern
## des Spielstands meldet es dagegen per Signal an den UiDirector.

signal close_requested

## Kennung für den Fenster-Umschalter ("inventory", "character", "quests", "menu", "dialog", "title", "gameover", "victory").
var id := ""
## Esc und Klick daneben schließen nur, wenn das Fenster das erlaubt (Titel, Game Over, Sieg nicht).
var dismissable := true
var min_width := 520.0:
	set(value):
		min_width = value
		custom_minimum_size.x = value

var body := VBoxContainer.new()
var _title := Label.new()
var _close := UiStyle.button("✕")


func _init(window_id: String, title: String = "", has_close: bool = true) -> void:
	id = window_id
	add_theme_stylebox_override("panel", UiStyle.box(UiStyle.BG, UiStyle.BORDER_HI, 4, 2, 12))
	var column := VBoxContainer.new()
	column.add_theme_constant_override("separation", 8)
	add_child(column)
	if title != "" or has_close:
		var head := HBoxContainer.new()
		_title.text = title
		_title.add_theme_font_size_override("font_size", 22)
		_title.add_theme_color_override("font_color", UiStyle.GOLD)
		_title.size_flags_horizontal = Control.SIZE_EXPAND_FILL
		head.add_child(_title)
		if has_close:
			_close.pressed.connect(func() -> void: close_requested.emit())
			head.add_child(_close)
		column.add_child(head)
	body.add_theme_constant_override("separation", 8)
	column.add_child(body)
	custom_minimum_size.x = min_width


func set_title(text: String, color: Color = UiStyle.GOLD) -> void:
	_title.text = text
	_title.add_theme_color_override("font_color", color)


## Inhalt neu aufbauen (Unterklassen überschreiben): wird beim Öffnen und nach jeder Aktion gerufen.
func refresh() -> void:
	pass


func clear_body() -> void:
	for c in body.get_children():
		body.remove_child(c)
		c.queue_free()
