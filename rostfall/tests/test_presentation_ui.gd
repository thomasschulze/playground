extends TestCase
## Phase 6: Oberfläche, Speichern und Audio. Die Hauptszene läuft headless; Eingaben werden als Ereignisse an den InputController
## gegeben bzw. als Knopfdruck ausgelöst. Spielstände gehen in temporäre Dateien, nie in den echten Spielstand.
## Hinweis: Engine-Fehler (SCRIPT ERROR) landen nur im Log – den Testlauf immer auf "SCRIPT ERROR" prüfen.

const MAIN_SCENE := "res://scripts/presentation/main.tscn"
const TMP_SAVE := "user://test_ui_save.json"
const TMP_OPTIONS := "user://test_ui_options.json"


func _boot(extra: Dictionary = {}) -> Node:
	for p in [TMP_SAVE, TMP_OPTIONS]:
		if FileAccess.file_exists(p):
			DirAccess.remove_absolute(p)
	var main: Node = (load(MAIN_SCENE) as PackedScene).instantiate()
	var args := {"seed": "42", "save_path": TMP_SAVE, "options_path": TMP_OPTIONS}
	args.merge(extra, true)
	main.start_args = args
	tree.root.add_child(main)
	return main


func _free(main: Node) -> void:
	main.queue_free()
	tree.root.remove_child(main)
	main.free()
	for p in [TMP_SAVE, TMP_OPTIONS]:
		if FileAccess.file_exists(p):
			DirAccess.remove_absolute(p)


func _key(main: Node, keycode: Key) -> void:
	var e := InputEventKey.new()
	e.physical_keycode = keycode
	e.pressed = true
	main.input._unhandled_input(e)


func _find_button(root: Node, text: String) -> Button:
	if root is Button and (root as Button).text == text:
		return root
	for c in root.get_children():
		var b := _find_button(c, text)
		if b != null:
			return b
	return null


func _press(root: Node, text: String) -> bool:
	var b := _find_button(root, text)
	if not check(b != null, "Knopf „%s“ gefunden" % text):
		return false
	b.pressed.emit()
	return true


func _npc(g: Game, id: String) -> Actor:
	for a in g.level.actors:
		if a.kind == "npc" and a.npc == id:
			return a
	return null


## Stellt den Spieler auf ein freies Nachbarfeld des Akteurs.
func _stand_next_to(g: Game, a: Actor) -> void:
	for d in Const.DIRS8:
		var x := a.x + d.x
		var y := a.y + d.y
		if g.level.is_walkable(x, y) and g.level.actor_at(x, y) == null:
			g.move_actor(g.player, x, y, true)
			return


# ------------------------------------------------------------------------------- Spielfluss

func test_demo_game_under_title_does_not_overwrite_save() -> void:
	for p in [TMP_SAVE, TMP_OPTIONS]:
		if FileAccess.file_exists(p):
			DirAccess.remove_absolute(p)
	var f := FileAccess.open(TMP_SAVE, FileAccess.WRITE)
	f.store_string("ECHTER SPIELSTAND")
	f.close()
	var main: Node = (load(MAIN_SCENE) as PackedScene).instantiate()
	main.start_args = {"seed": "42", "save_path": TMP_SAVE, "options_path": TMP_OPTIONS}
	tree.root.add_child(main)
	check_equal(main.windows.current_id(), "title", "Titel offen")
	check_equal(FileAccess.get_file_as_string(TMP_SAVE), "ECHTER SPIELSTAND", "Demo-Spiel überschreibt den Spielstand nicht")
	main.game.wait()
	main.game.events.autosave.emit({})
	check_equal(FileAccess.get_file_as_string(TMP_SAVE), "ECHTER SPIELSTAND", "Auch im Menümodus wird nichts gespeichert")
	_free(main)


func test_title_to_quest_to_ruinen_and_save_load() -> void:
	var main := _boot()
	var g: Game = main.game
	var w: WindowManager = main.windows
	check_equal(w.current_id(), "title", "Titel offen beim Start")
	check_equal(g.mode, Game.MODE_MENU, "Spiel im Menümodus unter dem Titel")
	# Klassenwahl: Klick auf die Karte des Hackers
	var title := w.current()
	var card: Control = null
	for c in title.find_children("*", "PanelContainer", true, false):
		if (c as Control).custom_minimum_size.x == 260.0 and (c as Control).get_child(0).get_child_count() > 2:
			var name_label := (c as Control).get_child(0).get_child(1) as Label
			if name_label != null and name_label.text == "Hacker":
				card = c
	check(card != null, "Klassenkarte Hacker gefunden")
	if card != null:
		var click := InputEventMouseButton.new()
		click.button_index = MOUSE_BUTTON_LEFT
		click.pressed = true
		card.gui_input.emit(click)
	check(_press(w.current(), "Neues Spiel"), "Neues Spiel startet")
	check_equal(g.mode, Game.MODE_PLAY, "Spielmodus nach Start")
	check_equal(g.player.class_id, "hacker", "gewählte Klasse")
	check(not w.is_open(), "Titel geschlossen")
	check(FileAccess.file_exists(TMP_SAVE), "Start speichert automatisch")
	check_equal(g.level.id, "lager", "Start im Lager")
	# Brandt ansprechen (Taste F)
	var brandt := _npc(g, "brandt")
	check(brandt != null, "Brandt im Lager")
	_stand_next_to(g, brandt)
	_key(main, KEY_F)
	check_equal(w.current_id(), "dialog", "Dialog mit Brandt offen")
	check_equal(g.quests.status("erstkontakt"), "none", "Quest vorher nicht angenommen")
	check(_press(w.current(), "Annehmen"), "Quest annehmen")
	check_equal(g.quests.status("erstkontakt"), "active", "Quest aktiv")
	w.dismiss()
	check(not w.is_open(), "Esc schließt den Dialog")
	# Ruinen
	g.enter_level("ruinen:0", "stairs", "lager")
	main.world._process(0.05)
	check_equal(main.world.level.id, "ruinen:0", "Weltansicht folgt in die Ruinen")
	check_equal(main.audio.current_biome(), "ruinen", "Musik wechselt ins Biom")
	# Speichern und Laden
	var turn_before: int = g.turn
	check(main.store.save(), "Speichern")
	g.wait()
	check(g.turn != turn_before, "Spiel läuft weiter")
	check_equal(main.store.load_save(), SaveCodec.OK, "Laden")
	check_equal(g.turn, turn_before, "Zugzähler aus dem Spielstand")
	check_equal(g.quests.status("erstkontakt"), "active", "Quest bleibt nach dem Laden aktiv")
	check_equal(g.level.id, "ruinen:0", "Level bleibt nach dem Laden")
	_free(main)


func test_window_keys_escape_and_input_modes() -> void:
	var main := _boot({"class": "brecher"})
	var g: Game = main.game
	var w: WindowManager = main.windows
	check_equal(g.mode, Game.MODE_PLAY, "Spiel läuft ohne Titel (Kommandozeilenstart)")
	_key(main, KEY_I)
	check_equal(w.current_id(), "inventory", "I öffnet den Rucksack")
	var x := g.player.x
	var y := g.player.y
	_key(main, KEY_D)
	check(g.player.x == x and g.player.y == y, "Bei offenem Fenster keine Bewegung")
	_key(main, KEY_I)
	check(not w.is_open(), "I schließt den Rucksack wieder")
	_key(main, KEY_K)
	check_equal(w.current_id(), "character", "K öffnet den Charakter")
	_key(main, KEY_J)
	check_equal(w.current_id(), "quests", "J ersetzt durch Aufgaben")
	_key(main, KEY_ESCAPE)
	check(not w.is_open(), "Esc schließt")
	_key(main, KEY_ESCAPE)
	check_equal(w.current_id(), "menu", "Esc im Spiel öffnet das Menü")
	_key(main, KEY_ESCAPE)
	check(not w.is_open(), "Esc schließt das Menü")
	# Im Spiel wieder Eingabe: Warten (Leertaste) zählt einen Zug
	var t: int = g.turn
	_key(main, KEY_SPACE)
	check(g.turn > t, "Leertaste wartet wieder")
	# Menümodus: keine Fenstertasten
	g.set_mode(Game.MODE_MENU)
	_key(main, KEY_I)
	check(not w.is_open(), "Im Menümodus öffnet I nichts")
	_free(main)


func test_game_over_and_wake_up() -> void:
	var main := _boot({"class": "brecher"})
	var g: Game = main.game
	var w: WindowManager = main.windows
	g.player.hp = 0
	g.on_player_death()
	check_equal(g.mode, Game.MODE_DEAD, "Spieler tot")
	check(main.hud != null, "HUD vorhanden")
	# Die Anzeige kommt nach kurzer Verzögerung; hier direkt den Handler der Fenster prüfen
	var win := GameOverWindow.new(g, RandomNumberGenerator.new())
	w.open(win)
	check_equal(w.current_id(), "gameover", "Game-Over-Fenster")
	check(_press(win, "Im Lager aufwachen"), "Aufwachen-Knopf")
	_free(main)


# ------------------------------------------------------------------------------- Speichern

func test_store_codes_options_and_failures() -> void:
	var main := _boot({"class": "spaeher"})
	var g: Game = main.game
	var store: Store = main.store
	check(not store.has_save() or store.save(), "Speichern möglich")
	var code := store.export_code()
	check(code.length() > 20, "Export-Code nicht leer")
	g.wait()
	var turn_now: int = g.turn
	check_equal(store.import_code(code), SaveCodec.OK, "Eigener Code lässt sich importieren")
	check(g.turn < turn_now, "Import setzt den Spielstand zurück")
	var err := store.import_code("das ist kein code")
	check_equal(err, "Der Code ist ungültig.", "Ungültiger Code liefert eine klare Fehlermeldung")
	check_equal(g.player.class_id, "spaeher", "Fehlschlag lässt das Spiel unverändert")
	# Optionen
	var o := store.options()
	check_equal(o["sfx"], 0.6, "Standardwert SFX")
	check_equal(o["mute"], false, "Standardwert Stumm")
	o["music"] = 0.2
	o["mute"] = true
	check(store.save_options(o), "Optionen speichern")
	var back := store.options()
	check_equal(back["music"], 0.2, "Musiklautstärke bleibt")
	check_equal(back["mute"], true, "Stumm bleibt")
	# Kein Speichern im Todesmodus
	g.set_mode(Game.MODE_DEAD)
	check(not store.save(), "Im Todesmodus wird nicht gespeichert")
	_free(main)


func test_autosave_on_events() -> void:
	var main := _boot({"class": "brecher"})
	var g: Game = main.game
	if FileAccess.file_exists(TMP_SAVE):
		DirAccess.remove_absolute(TMP_SAVE)
	g.events.autosave.emit({})
	check(FileAccess.file_exists(TMP_SAVE), "autosave schreibt den Spielstand")
	DirAccess.remove_absolute(TMP_SAVE)
	g.events.save.emit({})
	check(FileAccess.file_exists(TMP_SAVE), "save schreibt den Spielstand")
	main._notification(Node.NOTIFICATION_WM_CLOSE_REQUEST)
	check(FileAccess.file_exists(TMP_SAVE), "Fensterschließen speichert")
	_free(main)


# ------------------------------------------------------------------------------- HUD, Texte, Audio

func test_hud_reflects_state_and_events() -> void:
	var main := _boot({"class": "brecher"})
	var g: Game = main.game
	var hud: Hud = main.hud
	hud.refresh()
	g.log_text("Prüftext im Log", "hint")
	check(hud.find_children("*", "Label", true, false).any(func(l: Node) -> bool: return (l as Label).text == "Prüftext im Log"), "Logzeile erscheint im HUD")
	g.events.levelup.emit({"newLevel": 4})
	check_equal(hud.banner_text(), "Stufe 4", "Banner bei Stufenaufstieg")
	main.input.hint_changed.emit("Ziel wählen")
	check(hud.find_children("*", "Label", true, false).any(func(l: Node) -> bool: return (l as Label).text == "Ziel wählen"), "Hinweistext im HUD")
	_free(main)


func test_hover_text_shows_hit_chance_and_danger() -> void:
	var main := _boot({"class": "brecher", "level": "ruinen:0"})
	var g: Game = main.game
	var enemy: Actor = null
	for a in g.level.actors:
		if a.kind == "enemy" and a.alive:
			enemy = a
			break
	check(enemy != null, "Gegner in den Ruinen")
	if enemy != null:
		g.level.visible[enemy.y * g.level.w + enemy.x] = 1
		g.level.explored[enemy.y * g.level.w + enemy.x] = 1
		var txt := HoverText.for_tile(g, enemy.x, enemy.y)
		check_contains(txt, "Trefferchance", "Tooltip nennt die Trefferchance")
		check(not txt.contains("Greift im nächsten Zug an"), "ohne Ankündigung keine Warnung")
		enemy.pending = {"kind": "blast", "tiles": [Vector2i(enemy.x, enemy.y)]}
		check_contains(HoverText.for_tile(g, enemy.x, enemy.y), "Greift im nächsten Zug an", "Angekündigter Angriff wird im Tooltip genannt")
	_free(main)


func test_item_text_is_german_and_escaped() -> void:
	var g := Game.new()
	g.new_game({"classId": "brecher", "name": "T", "seed": 3})
	for it: Dictionary in g.player.inventory:
		var tip := ItemText.item_tip(it)
		check(tip != "" and not tip.contains("undefined"), "Tooltip für %s" % it.get("id", "?"))
	check_contains(ItemText.plain_tip("[b]X", "y"), "[lb]", "BBCode im Titel wird maskiert")
	g.dispose()


func test_audio_director_maps_events() -> void:
	var main := _boot({"class": "brecher"})
	var g: Game = main.game
	var a: AudioDirector = main.audio
	a.played.clear()
	var enemy := Actor.new()
	enemy.name = "Dummy"
	g.events.hit.emit({"target": enemy, "dmg": 3, "crit": false})
	g.events.hit.emit({"target": enemy, "dmg": 9, "crit": true})
	g.events.hit.emit({"target": g.player, "dmg": 2, "crit": false})
	g.events.hit.emit({"target": enemy, "dmg": 1, "dot": true})
	g.events.levelup.emit({"newLevel": 2})
	g.events.sfx.emit("deny")
	check_equal(a.played, ["hit", "crit", "hurt", "levelup", "deny"] as Array[String], "Ereignisse → Effektnamen")
	# Lautstärke und Stumm landen auf den Bussen
	a.apply_options({"sfx": 0.5, "music": 0.25, "mute": true})
	check(AudioServer.is_bus_mute(AudioServer.get_bus_index(AudioBuses.MASTER)), "Stumm schaltet den Master-Bus")
	a.apply_options({"sfx": 0.5, "music": 0.25, "mute": false})
	check(not AudioServer.is_bus_mute(AudioServer.get_bus_index(AudioBuses.MASTER)), "Ton wieder an")
	main.world._process(0.05)
	_free(main)


func test_baked_audio_files_exist() -> void:
	var manifest: Variant = JSON.parse_string(FileAccess.get_file_as_string("res://assets/audio/audio_manifest.json"))
	check(manifest is Dictionary, "Audio-Manifest lesbar")
	for n in ["hit", "crit", "miss", "shot", "zap", "blast", "hurt", "death", "robotdeath", "coin", "pickup", "equip", "drink", "click", "deny", "stairs", "levelup", "quest", "alert", "victory", "thunder", "skill", "step_0", "step_1", "step_2"]:
		check(ResourceLoader.exists("res://assets/audio/sfx/%s.wav" % n), "SFX %s vorhanden" % n)
	for biome in ["lager", "ruinen", "fabrik", "kern"]:
		for i in 5:
			check(ResourceLoader.exists("res://assets/audio/music/pad_%s_%d.wav" % [biome, i]), "Pad %s_%d" % [biome, i])


# ------------------------------------------------------------------------------- Weniger Effekte

## Knopf `choice` in der Auswahlreihe mit der Beschriftung `caption` (Einstellungen im Menü).
func _choice_button(root: Node, caption: String, choice: String) -> Button:
	if root is HBoxContainer:
		var kids := root.get_children()
		if not kids.is_empty() and kids[0] is Label and (kids[0] as Label).text == caption:
			for k in kids:
				if k is Button and (k as Button).text == choice:
					return k
	for c in root.get_children():
		var b := _choice_button(c, caption, choice)
		if b != null:
			return b
	return null


func test_reduced_effects_option_takes_effect() -> void:
	var main := _boot({"class": "brecher", "level": "ruinen:0"})
	var w: WorldView = main.world
	var fx := w.effects
	# Normalbetrieb: Wackeln, Blitz und Regen sind möglich
	fx.rain_enabled = true
	fx.add_shake(8.0)
	fx.update(0.016)
	check(fx.shake > 0.0, "Ohne Option wackelt der Bildschirm")
	check(fx.raining(), "Ohne Option regnet es im Regengebiet")
	var before := 0
	for i in 200:
		fx.particles.add({"x": 0.0, "y": 0.0})
	before = fx.particles.count()
	# Menü-Schalter betätigen: Optionen werden gespeichert und angewandt
	main.director.toggle("menu")
	var menu: GameWindow = main.windows.current()
	menu._goto("settings")
	var on := _choice_button(menu, "Wenig Effekte", "An")
	check(on != null, "Schalter „Wenig Effekte“ in den Einstellungen")
	if on != null:
		on.button_pressed = true
		on.pressed.emit()
	check_equal(main.store.options()["reduced"], true, "Option wird gespeichert")
	check(fx.reduced, "Option erreicht die Effekte")
	fx.add_shake(8.0)
	fx.screen_flash = 1.0
	fx.lightning = 1.0
	fx.update(0.016)
	check_equal(fx.shake, 0.0, "Kein Wackeln")
	check_equal(fx.screen_flash, 0.0, "Kein Bildschirmblitz")
	check_equal(fx.lightning, 0.0, "Kein Gewitter")
	check(not fx.raining(), "Kein Regen")
	var added := 0
	var start := fx.particles.count()
	for i in 200:
		fx.particles.add({"x": 0.0, "y": 0.0})
	added = fx.particles.count() - start
	check(added <= 100 and added < before, "Nur jedes zweite Partikel entsteht (%d von 200)" % added)
	var mat: ShaderMaterial = w._composite_mat
	check_equal(mat.get_shader_parameter("bloom"), 0.0, "Kein Bloom")
	# Ausschalten stellt alles wieder her
	var off := _choice_button(menu, "Wenig Effekte", "Aus")
	if off != null:
		off.button_pressed = true
		off.pressed.emit()
	check(not fx.reduced and fx.raining(), "Normalzustand zurück")
	check_equal(mat.get_shader_parameter("bloom"), WorldView.DEFAULT_BLOOM, "Bloom wieder an")
	_free(main)


func test_saved_reduced_option_is_applied_at_start() -> void:
	for p in [TMP_SAVE, TMP_OPTIONS]:
		if FileAccess.file_exists(p):
			DirAccess.remove_absolute(p)
	var f := FileAccess.open(TMP_OPTIONS, FileAccess.WRITE)
	f.store_string('{"sfx": 0.6, "music": 0.35, "mute": false, "reduced": true}')
	f.close()
	var main: Node = (load(MAIN_SCENE) as PackedScene).instantiate()
	main.start_args = {"seed": "42", "class": "brecher", "save_path": TMP_SAVE, "options_path": TMP_OPTIONS}
	tree.root.add_child(main)
	check(main.world.effects.reduced, "Gespeicherte Option gilt schon beim Start")
	_free(main)
