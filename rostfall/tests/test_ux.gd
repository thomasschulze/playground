extends TestCase
## Spielgefühl: Grafikoptionen, UI-Skalierung, Laufen bei gehaltener Taste, flüssige Schritt-Animation.

const MAIN_SCENE := "res://scripts/presentation/main.tscn"
const TMP_SAVE := "user://test_ux_save.json"
const TMP_OPTIONS := "user://test_ux_options.json"


func _boot() -> Node:
	for p in [TMP_SAVE, TMP_OPTIONS]:
		if FileAccess.file_exists(p):
			DirAccess.remove_absolute(p)
	var main: Node = (load(MAIN_SCENE) as PackedScene).instantiate()
	main.start_args = {"seed": "42", "class": "brecher", "level": "ruinen:0", "save_path": TMP_SAVE, "options_path": TMP_OPTIONS}
	tree.root.add_child(main)
	return main


func _free(main: Node) -> void:
	main.queue_free()
	tree.root.remove_child(main)
	main.free()
	for p in [TMP_SAVE, TMP_OPTIONS]:
		if FileAccess.file_exists(p):
			DirAccess.remove_absolute(p)


func _press(key: Key, down: bool) -> InputEventKey:
	var e := InputEventKey.new()
	e.physical_keycode = key
	e.pressed = down
	Input.parse_input_event(e)
	Input.flush_buffered_events()  # sonst bleibt is_physical_key_pressed bis zum nächsten Frame unverändert
	return e


func test_display_settings_lookup() -> void:
	check_equal(DisplaySettings.ui_scale({"ui_size": 1}), 1.0, "Normal = 1,0")
	check_equal(DisplaySettings.ui_scale({}), 1.25, "Standard = Groß")
	check_equal(DisplaySettings.ui_scale({"ui_size": 99}), 1.75, "Index wird begrenzt")
	check_equal(DisplaySettings.world_zoom({"zoom": 0}), 0, "Auto")
	check_equal(DisplaySettings.world_zoom({"zoom": 1}), 2, "Option 1 = 2×")
	check_equal(DisplaySettings.world_zoom({"zoom": 3}), 4, "Option 3 = 4×")


func test_int_options_survive_json() -> void:
	var main := _boot()
	var store: Store = main.store
	var o := store.options()
	check_equal(o["ui_size"], 2, "Standard Oberflächengröße")
	o["ui_size"] = 3
	o["display"] = 1
	o["vsync"] = false
	check(store.save_options(o), "Optionen speichern")
	var back := store.options()
	check_equal(back["ui_size"], 3, "Int-Option bleibt (JSON liefert float)")
	check_equal(back["display"], 1, "Anzeigemodus bleibt")
	check_equal(back["vsync"], false, "VSync bleibt")
	_free(main)


func test_ui_scale_and_world_scale_follow_options() -> void:
	var main := _boot()
	main.director.options_changed.emit({"sfx": 0.5, "music": 0.5, "mute": false, "reduced": false, "display": 0, "resolution": 0, "vsync": true, "ui_size": 3, "zoom": 2})
	check_equal(tree.root.content_scale_factor, 1.5, "UI-Faktor wird gesetzt")
	check_equal(main.world.scale_factor, 3, "Weltzoom 3×")
	main.director.options_changed.emit({"sfx": 0.5, "music": 0.5, "mute": false, "reduced": false, "display": 0, "resolution": 0, "vsync": true, "ui_size": 1, "zoom": 0})
	check_equal(tree.root.content_scale_factor, 1.0, "UI-Faktor zurück")
	check(main.world.scale_factor >= 2 and main.world.scale_factor <= 4, "Auto-Zoom ganzzahlig 2–4")
	_free(main)


func test_settings_page_changes_options() -> void:
	var main := _boot()
	var menu := MenuWindow.new(main.store)
	var seen: Array[Dictionary] = []
	menu.options_changed.connect(func(o: Dictionary) -> void: seen.append(o))
	main.windows.open(menu)
	menu._goto("settings")
	var b := _find_button(menu, "Groß")
	check(b != null, "Größenauswahl vorhanden")
	_find_button(menu, "Riesig").button_pressed = true
	_find_button(menu, "Riesig").pressed.emit()
	check(not seen.is_empty() and seen[-1]["ui_size"] == 4, "Auswahl Riesig meldet ui_size 4")
	check_equal(main.store.options()["ui_size"], 4, "Auswahl wird gespeichert")
	_free(main)


func _find_button(root: Node, text: String) -> Button:
	if root is Button and (root as Button).text == text:
		return root
	for c in root.get_children():
		var b := _find_button(c, text)
		if b != null:
			return b
	return null


func test_held_key_walks_continuously() -> void:
	var main := _boot()
	var g: Game = main.game
	var turn0: int = g.turn
	var ev := _press(KEY_D, true)
	main.input._unhandled_input(ev)
	for i in 30:  # ~0,6 s bei gehaltener Taste
		main.input._process(0.02)
		OS.delay_msec(20)
	var held_turns: int = g.turn - turn0
	_press(KEY_D, false)
	check(held_turns >= 2, "Gehaltene Taste läuft mehrere Schritte (%d)" % held_turns)
	var turn1: int = g.turn
	for i in 15:
		main.input._process(0.02)
		OS.delay_msec(20)
	check_equal(g.turn, turn1, "Nach dem Loslassen kein weiterer Schritt")
	_free(main)


func test_tap_steps_once_and_chord_makes_diagonal() -> void:
	var main := _boot()
	var g: Game = main.game
	var p := g.player
	var turn0: int = g.turn
	var ev := _press(KEY_D, true)
	main.input._unhandled_input(ev)
	_press(KEY_D, false)
	for i in 8:
		main.input._process(0.02)
		OS.delay_msec(20)
	check(g.turn - turn0 <= 1, "Kurzes Antippen = höchstens ein Schritt")
	# Zwei Tasten fast gleichzeitig → eine diagonale Bewegung
	g.enter_level("lager", "spawn", "lager")
	var pos := Vector2i(p.x, p.y)
	var e1 := _press(KEY_W, true)
	main.input._unhandled_input(e1)
	var e2 := _press(KEY_D, true)
	main.input._unhandled_input(e2)
	main.input._process(0.02)
	_press(KEY_W, false)
	_press(KEY_D, false)
	var moved := Vector2i(p.x, p.y) - pos
	check(moved == Vector2i(1, -1) or moved == Vector2i.ZERO, "W+D bewegt diagonal (oder ist blockiert), war %s" % moved)
	_free(main)


func test_chained_steps_are_linear_single_steps_ease() -> void:
	var main := _boot()
	var v: ActorView = main.world.entities.ensure_view(main.game.player)
	check(v != null, "Ansicht des Spielers")
	if v == null:
		_free(main)
		return
	v.enqueue_move(Vector2i(5, 5), Vector2i(6, 5), false)
	v.update(0.016, 0.0, main.game.level)
	check(not v.cur.get("linear", true), "Erster Schritt nach Ruhe wird weich angefahren")
	for i in 8:  # 8 × 16 ms > Schrittdauer 120 ms: der Schritt ist gerade zu Ende
		v.update(0.016, 0.0, main.game.level)
	v.enqueue_move(Vector2i(6, 5), Vector2i(7, 5), false)
	v.update(0.016, 0.0, main.game.level)
	check(v.cur != null and v.cur.get("linear", false), "Folgeschritt läuft linear (durchgehendes Gleiten)")
	_free(main)
