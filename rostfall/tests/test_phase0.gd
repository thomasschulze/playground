extends TestCase
## Dummy-Test für Phase 0: prüft nur, dass Runner, Projekt und Eingabe-Aktionen funktionieren.


func test_runner_works() -> void:
	check_equal(1 + 1, 2, "Arithmetik")


func test_input_map_has_all_actions() -> void:
	var expected := [
		"move_n", "move_s", "move_w", "move_e", "move_nw", "move_ne", "move_sw", "move_se",
		"skill_1", "skill_2", "skill_3", "skill_4", "skill_5", "skill_6",
		"wait", "interact", "rest", "auto_explore", "quick_heal", "pickup",
		"toggle_inventory", "toggle_character", "toggle_quests", "menu",
	]
	for action in expected:
		check(InputMap.has_action(action), "Aktion fehlt: %s" % action)


func test_font_present() -> void:
	check(FileAccess.file_exists("res://assets/fonts/PixelifySans.ttf"), "Pixelify Sans fehlt")
	check(FileAccess.file_exists("res://assets/fonts/OFL.txt"), "OFL.txt fehlt")
