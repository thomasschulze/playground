extends TestCase
## Presentation rules that need no window: what the pointer means (VerbResolver), the shared
## press gesture, manifest readouts, plus the content/data contracts they rely on.


func _preview() -> void:
	Session.start_preview()


func test_resolver_hotspot_hover_and_click_agree() -> void:
	_preview()
	var verbs := VerbResolver.new(Session)
	var r := verbs.resolve(VerbResolver.Target.hotspot("werkzeugkiste"))
	check_equal(r.label, Session.view.visible_hotspot("werkzeugkiste").name, "Hover zeigt den Hotspot-Namen")
	check_equal(r.cursor, GameCursor.Shape.HOT, "Hotspot-Cursor")
	check(not r.highlight, "ohne Gegenstand keine Hervorhebung")
	r.perform()
	check(Session.view.has_item("sicherung"), "Klick führt dieselbe Auflösung aus (Sicherung gefunden)")


func test_resolver_carried_item_uses_story_text() -> void:
	_preview()
	var verbs := VerbResolver.new(Session)
	verbs.resolve(VerbResolver.Target.hotspot("werkzeugkiste")).perform()
	var changes: Array[String] = []
	verbs.carried_changed.connect(func(id: String) -> void: changes.append(id))
	verbs.resolve(VerbResolver.Target.item("sicherung")).perform()
	check_equal(verbs.carried, "sicherung", "Klick auf Gegenstand nimmt ihn als Cursor")
	var r := verbs.resolve(VerbResolver.Target.hotspot("sicherungskasten"))
	var expected: String = Session.story["use_with"] % [Session.view.item("sicherung").name, Session.view.visible_hotspot("sicherungskasten").name]
	check_equal(r.label, expected, "„Benutze … mit …“ kommt aus den Story-Texten")
	check(r.highlight, "Hervorhebung mit Gegenstand")
	var nothing := verbs.resolve(VerbResolver.Target.nothing())
	check_equal(nothing.label, Session.story["use_with_pending"] % Session.view.item("sicherung").name, "Text ohne Ziel")
	r.perform()
	check_equal(verbs.carried, "", "nach dem Benutzen ist der Cursor wieder leer")
	check(not Session.view.has_item("sicherung"), "Sicherung eingesetzt")
	check_equal(changes, ["sicherung", ""] as Array[String], "carried_changed meldet Aufnehmen und Ablegen")


func test_resolver_look_with_carried_item_drops_it() -> void:
	_preview()
	var verbs := VerbResolver.new(Session)
	verbs.resolve(VerbResolver.Target.hotspot("werkzeugkiste")).perform()
	verbs.carry("sicherung")
	verbs.resolve(VerbResolver.Target.hotspot("fenster"), VerbResolver.Verb.LOOK).perform()
	check_equal(verbs.carried, "", "Rechtsklick legt den Gegenstand zurück")
	check(Session.view.has_item("sicherung"), "… ohne ihn zu benutzen")


func test_exit_cursor_shapes() -> void:
	check_equal(GameCursor.shape_for_exit(HotspotDef.ExitDirection.LEFT), GameCursor.Shape.LEFT, "links")
	check_equal(GameCursor.shape_for_exit(HotspotDef.ExitDirection.DOWN), GameCursor.Shape.DOWN, "unten")
	check_equal(GameCursor.shape_for_exit(HotspotDef.ExitDirection.NONE), GameCursor.Shape.HOT, "ohne Richtung")


func test_press_gesture_short_click_is_use() -> void:
	var g := PressGesture.new()
	g.press(Vector2(10, 10))
	check(g.is_pressed, "gedrückt")
	check_equal(g.release(Vector2(11, 10)), VerbResolver.Verb.USE, "kurzer Klick = benutzen")
	check(not g.is_pressed, "losgelassen")


func test_terminal_digits_are_manifest_readouts() -> void:
	_preview()
	var room := RoomCatalog.instantiate("station.terminal")
	for i in StationLogic.DIGIT_COUNT:
		var label := room.get_node_or_null("readouts/digit_%d/text" % (i + 1)) as ValueReadout
		if check(label != null, "Ziffer %d fehlt" % (i + 1)):
			label.refresh(Session.view)
			check_equal(label.text, "0", "Startwert aus dem Inhalt (initial_values)")
	room.free()


func test_content_is_valid_and_complete() -> void:
	var content := ChronosContent.create()
	var world := World.new(content)
	check_equal(world.errors, [] as Array[String], "Inhalt ohne Validierungsfehler")
	check(not content.intro_timeline.is_empty() and not content.ending_timeline.is_empty(), "Timelines im Inhalt")
	check(world.has_scene(content.ending_scene_id), "Endszene existiert")
	for key in ["use_with", "use_with_pending", "title", "ending_title"]:
		check(content.story.has(key), "Story-Text %s fehlt" % key)


func test_destination_years() -> void:
	var by_id := {}
	for d in ChronosDestinations.all():
		by_id[d.id] = d
	check_equal(by_id["urwald"].display_year, "-150 MIO", "Anzeige-Jahr")
	check_equal(by_id["home"].window_view, "lab", "Heimkehr zeigt das Labor im Fenster")
	check_equal(by_id["burg"].window_view, "burg", "Standard: eigene id")
	check_equal(Destination.format_year(-150000000.0), "-150 MIO", "Millionen")
	check_equal(Destination.format_year(1347.4), "1347", "Jahr")


func test_save_keeps_types() -> void:
	var saves := SaveService.new("user://test_save.json")
	saves.write({"n": 3, "list": [1, 2], "s": "x"})
	var back := saves.read()
	check(back.get("n") is int, "int bleibt int")
	check(back.get("list", [])[0] is int, "Array-Elemente bleiben int")
	saves.erase()
	check(not saves.has_save(), "gelöscht")


func test_hotspot_use_reactions_are_exclusive() -> void:
	check_equal(HotspotDef.use_reaction_count({"id": "a", "use": "x"}), 1, "eine Reaktion")
	check_equal(HotspotDef.use_reaction_count({"id": "a", "use": "x", "exit": "lab"}), 2, "zwei werden erkannt")
