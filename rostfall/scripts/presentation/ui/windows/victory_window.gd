class_name VictoryWindow
extends GameWindow
## Siegesbildschirm nach MAMA (Screens.victory in JS) mit Statistik. Nicht per Esc schließbar.

signal continue_requested
signal title_requested



func _init(game: Game) -> void:
	super("victory", "", false)
	dismissable = false
	min_width = 600.0
	var head := UiStyle.label("MAMA ist offline", UiStyle.GOLD, 40)
	head.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	body.add_child(head)
	body.add_child(UiStyle.rich("Die Lichter gehen aus. Dann an. Dann erscheint ein Banner: „Wir haben unsere Datenschutzrichtlinien aktualisiert.“ Manche Probleme überleben jede Apokalypse.", 17, 560.0))
	var grid := GridContainer.new()
	grid.columns = 4
	grid.add_theme_constant_override("h_separation", 24)
	for pair: Array in [["Stufe", game.player.level], ["Besiegt", game.stats["kills"]], ["Züge", game.stats["turns"]], ["Niederlagen", game.stats["deaths"]]]:
		var cell := VBoxContainer.new()
		cell.add_child(UiStyle.label(pair[0], UiStyle.MUTED, 14))
		cell.add_child(UiStyle.label(str(pair[1]), UiStyle.TEXT, 22))
		grid.add_child(cell)
	body.add_child(grid)
	var row := HBoxContainer.new()
	var cont := UiStyle.button("Weiter erkunden", true, true)
	cont.pressed.connect(func() -> void: continue_requested.emit())
	var title := UiStyle.button("Zum Titel", false, true)
	title.pressed.connect(func() -> void: title_requested.emit())
	row.add_child(cont)
	row.add_child(title)
	body.add_child(row)
