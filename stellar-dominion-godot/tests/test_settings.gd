extends TestCase

const TMP := "user://test_settings_tmp.cfg"
const TMP_PROGRESS := "user://test_progress_tmp.cfg"


func _remove(path: String) -> void:
	if FileAccess.file_exists(path):
		DirAccess.remove_absolute(ProjectSettings.globalize_path(path))


func test_defaults() -> void:
	_remove(TMP)
	var s := Settings.new(TMP)
	check_equal(s.get_value("master"), 0.8, "master")
	check_equal(s.get_value("music"), 0.6, "music")
	check_equal(s.get_value("sfx"), 0.8, "sfx")
	check_equal(s.get_value("voice"), 0.9, "voice")
	check_equal(s.get_value("voiceEnabled"), true, "voiceEnabled")
	check_equal(s.get_value("scrollSpeed"), 1.0, "scrollSpeed")
	check_equal(s.get_value("gameSpeed"), 1.0, "gameSpeed")
	check_equal(s.get_value("difficulty"), "normal", "difficulty")
	check_equal(s.get_value("edgeScroll"), true, "edgeScroll")
	check(not FileAccess.file_exists(TMP), "ohne Änderung keine Datei")


func test_roundtrip() -> void:
	_remove(TMP)
	var s := Settings.new(TMP)
	s.set_value("master", 0.25)
	s.set_value("voiceEnabled", false)
	s.set_value("scrollSpeed", 1.5)
	s.set_value("gameSpeed", 1.5)
	s.set_value("difficulty", "hard")
	s.set_value("edgeScroll", false)
	check(s.persistent, "gespeichert")
	var t := Settings.new(TMP)
	check_equal(t.get_value("master"), 0.25, "master")
	check_equal(t.get_value("voiceEnabled"), false, "voiceEnabled")
	check_equal(t.get_value("scrollSpeed"), 1.5, "scrollSpeed")
	check_equal(t.get_value("gameSpeed"), 1.5, "gameSpeed")
	check_equal(t.get_value("difficulty"), "hard", "difficulty")
	check_equal(t.get_value("edgeScroll"), false, "edgeScroll")
	check_equal(t.get_value("music"), 0.6, "unveränderte Werte bleiben Standard")
	_remove(TMP)


func test_validation_and_signal() -> void:
	_remove(TMP)
	var s := Settings.new(TMP)
	var seen: Array = []
	s.changed.connect(func(key: String, value: Variant) -> void: seen.append([key, value]))
	s.set_value("difficulty", "nonsense")
	check_equal(s.get_value("difficulty"), "normal", "ungültige Schwierigkeit fällt auf Standard")
	check_equal(seen.size(), 0, "keine Änderung, kein Signal")
	s.set_value("gameSpeed", 3.0)
	check_equal(s.get_value("gameSpeed"), 1.0, "ungültiges Tempo")
	s.set_value("master", 7.0)
	check_equal(s.get_value("master"), 1.0, "Lautstärke geklemmt")
	check_equal(seen.size(), 1, "ein Signal für master")
	check_equal(seen[0][0], "master", "Signalschlüssel")
	s.set_value("gameSpeed", 2)
	check_equal(s.get_value("gameSpeed"), 2.0, "int wird zu float")
	_remove(TMP)


func test_game_speed_steps_clamp() -> void:
	_remove(TMP)
	var s := Settings.new(TMP)
	check_equal(s.step_game_speed(1), 1.5, "schneller")
	check_equal(s.step_game_speed(1), 2.0, "noch schneller")
	check_equal(s.step_game_speed(1), 2.0, "Obergrenze")
	for i in 10:
		s.step_game_speed(-1)
	check_equal(s.get_value("gameSpeed"), 0.5, "Untergrenze")
	_remove(TMP)


func test_corrupt_file_falls_back() -> void:
	var f := FileAccess.open(TMP, FileAccess.WRITE)
	f.store_string("[settings]\ngameSpeed=9.0\ndifficulty=\"x\"\nmaster=\"laut\"\nvoiceEnabled=false\n")
	f.close()
	var s := Settings.new(TMP)
	check_equal(s.get_value("gameSpeed"), 1.0, "ungültiges Tempo")
	check_equal(s.get_value("difficulty"), "normal", "ungültige Schwierigkeit")
	check_equal(s.get_value("master"), 0.8, "falscher Typ")
	check_equal(s.get_value("voiceEnabled"), false, "gültiger Wert bleibt")
	_remove(TMP)


func test_campaign_progress() -> void:
	_remove(TMP_PROGRESS)
	var ids: Array[int] = [1, 2, 3, 4]
	var p := CampaignProgress.new(ids, TMP_PROGRESS)
	check(not p.started(), "frisch")
	check_equal(p.next_target(), 1, "erstes Ziel")
	check(p.is_unlocked(1) and not p.is_unlocked(2), "nur Mission 1 frei")
	p.conquer(1, 2)
	check(p.is_conquered(1) and p.is_unlocked(2) and not p.is_unlocked(3), "Mission 2 frei")
	check_equal(p.best_rating(1), 2, "Bewertung")
	p.conquer(1, 1)
	check_equal(p.best_rating(1), 2, "Bestwert bleibt")
	check_equal(p.next_target(), 2, "nächstes Ziel")
	check(p.started() and not p.complete(), "begonnen, nicht fertig")
	var q := CampaignProgress.new(ids, TMP_PROGRESS)
	check(q.is_conquered(1) and q.is_unlocked(2), "Roundtrip")
	check_equal(q.best_rating(1), 2, "Bewertung gespeichert")
	check_equal(q.highest_unlocked_id(), 2, "höchste freigeschaltete Mission")
	q.reset()
	check(not q.started() and not q.is_conquered(1), "zurückgesetzt")
	_remove(TMP_PROGRESS)


func test_campaign_codes() -> void:
	_remove(TMP_PROGRESS)
	var ids: Array[int] = [1, 2, 3, 4, 5]
	var p := CampaignProgress.new(ids, TMP_PROGRESS)
	check_equal(p.code_for(3), MissionCodes.code_for_mission(3), "Code")
	check_equal(p.redeem_code("nope"), -1, "ungültig")
	check_equal(p.redeem_code(p.code_for(4)), 4, "Code einlösen")
	check(p.is_conquered(1) and p.is_conquered(3) and not p.is_conquered(4), "Vorgänger erobert")
	check(p.is_unlocked(4) and not p.is_unlocked(5), "Mission 4 frei")
	p.conquer(4, 3)
	check(p.is_unlocked(5), "Mission 5 nach Eroberung von 4 frei")
	for id in ids:
		p.conquer(id, 1)
	check(p.complete(), "Kampagne komplett")
	_remove(TMP_PROGRESS)
