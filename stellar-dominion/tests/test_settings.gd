extends TestCase

const TMP := "user://test_settings_tmp.cfg"
const TMP_PROGRESS := "user://test_progress_tmp.cfg"


func _remove(path: String) -> void:
	if FileAccess.file_exists(path):
		DirAccess.remove_absolute(ProjectSettings.globalize_path(path))


func test_defaults() -> void:
	_remove(TMP)
	var s := Settings.new(TMP)
	check_equal(s.master, 0.8, "master")
	check_equal(s.music, 0.6, "music")
	check_equal(s.sfx, 0.8, "sfx")
	check_equal(s.voice, 0.9, "voice")
	check_equal(s.voice_enabled, true, "voice_enabled")
	check_equal(s.scroll_speed, 1.0, "scroll_speed")
	check_equal(s.game_speed, 1.0, "game_speed")
	check_equal(s.difficulty, "normal", "difficulty")
	check_equal(s.edge_scroll, true, "edge_scroll")
	check(not FileAccess.file_exists(TMP), "ohne Änderung keine Datei")


func test_roundtrip_keeps_file_keys() -> void:
	_remove(TMP)
	var s := Settings.new(TMP)
	s.master = 0.25
	s.voice_enabled = false
	s.scroll_speed = 1.5
	s.game_speed = 1.5
	s.difficulty = "hard"
	s.edge_scroll = false
	check(s.last_save_succeeded, "gespeichert")
	var t := Settings.new(TMP)
	check_equal(t.master, 0.25, "master")
	check_equal(t.voice_enabled, false, "voice_enabled")
	check_equal(t.scroll_speed, 1.5, "scroll_speed")
	check_equal(t.game_speed, 1.5, "game_speed")
	check_equal(t.difficulty, "hard", "difficulty")
	check_equal(t.edge_scroll, false, "edge_scroll")
	check_equal(t.music, 0.6, "unveränderte Werte bleiben Standard")
	var cfg := ConfigFile.new()
	cfg.load(TMP)
	for key in ["master", "voiceEnabled", "scrollSpeed", "gameSpeed", "difficulty", "edgeScroll"]:
		check(cfg.has_section_key(Settings.SECTION, key), "Dateischlüssel %s bleibt camelCase" % key)
	_remove(TMP)


func test_validation_and_signal() -> void:
	_remove(TMP)
	var s := Settings.new(TMP)
	var seen: Array = []
	s.changed.connect(func(key: String, value: Variant) -> void: seen.append([key, value]))
	s.difficulty = "nonsense"
	check_equal(s.difficulty, "normal", "ungültige Schwierigkeit fällt auf Standard")
	check_equal(seen.size(), 0, "keine Änderung, kein Signal")
	s.game_speed = 3.0
	check_equal(s.game_speed, 1.0, "ungültiges Tempo")
	s.master = 7.0
	check_equal(s.master, 1.0, "Lautstärke geklemmt")
	check_equal(seen.size(), 1, "ein Signal für master")
	check_equal(seen[0][0], SettingsPort.MASTER, "Signalschlüssel")
	s.set_value(SettingsPort.GAME_SPEED, 2)
	check_equal(s.game_speed, 2.0, "int wird zu float")
	s.scroll_speed = 9.0
	check_equal(s.scroll_speed, 2.0, "Scrolltempo geklemmt")
	_remove(TMP)


func test_port_base_behaves_like_settings() -> void:
	# Die Testattrappe (reiner Speicher) prüft und meldet genauso wie `Settings`.
	_remove(TMP)
	var variants: Array[SettingsPort] = [SettingsPort.new(), Settings.new(TMP)]
	for s in variants:
		var seen := [0]
		s.changed.connect(func(_k: String, _v: Variant) -> void: seen[0] += 1)
		check_equal(s.master, 0.8, "Standard")
		s.master = -3.0
		check_equal(s.master, 0.0, "geklemmt")
		s.difficulty = "x"
		check_equal(s.difficulty, "normal", "ungültig → Standard")
		s.game_speed = 0.75
		check_equal(s.game_speed, 0.75, "erlaubtes Tempo")
		s.voice_enabled = false
		check_equal(s.voice_enabled, false, "bool")
		check_equal(seen[0], 3, "genau drei echte Änderungen")
		check_equal(s.step_game_speed(1), 1.0, "Tempostufe")
		s.reset_to_defaults()
		check_equal(s.master, 0.8, "zurückgesetzt")
	_remove(TMP)


func test_schema_lists_all_keys() -> void:
	check(not SettingsPort.is_known_key("nope") and SettingsPort.is_known_key(SettingsPort.MASTER), "Schlüsselprüfung")
	check(SettingsPort.SCHEMA.size() == 9, "neun Einstellungen")


func test_game_speed_steps_clamp() -> void:
	_remove(TMP)
	var s := Settings.new(TMP)
	check_equal(s.step_game_speed(1), 1.5, "schneller")
	check_equal(s.step_game_speed(1), 2.0, "noch schneller")
	check_equal(s.step_game_speed(1), 2.0, "Obergrenze")
	for i in 10:
		s.step_game_speed(-1)
	check_equal(s.game_speed, 0.5, "Untergrenze")
	_remove(TMP)


func test_corrupt_file_falls_back() -> void:
	var f := FileAccess.open(TMP, FileAccess.WRITE)
	f.store_string("[settings]\ngameSpeed=9.0\ndifficulty=\"x\"\nmaster=\"laut\"\nvoiceEnabled=false\n")
	f.close()
	var s := Settings.new(TMP)
	check_equal(s.game_speed, 1.0, "ungültiges Tempo")
	check_equal(s.difficulty, "normal", "ungültige Schwierigkeit")
	check_equal(s.master, 0.8, "falscher Typ")
	check_equal(s.voice_enabled, false, "gültiger Wert bleibt")
	_remove(TMP)


func test_campaign_progress() -> void:
	_remove(TMP_PROGRESS)
	var ids: Array[int] = [1, 2, 3, 4]
	var p := CampaignProgress.new(ids, TMP_PROGRESS)
	check(not p.has_started(), "frisch")
	check_equal(p.next_mission_id(), 1, "erstes Ziel")
	check(p.is_unlocked(1) and not p.is_unlocked(2), "nur Mission 1 frei")
	check(not p.is_unlocked(99), "unbekannte Mission gilt als gesperrt")
	p.conquer(1, 2)
	check(p.is_conquered(1) and p.is_unlocked(2) and not p.is_unlocked(3), "Mission 2 frei")
	check_equal(p.best_rating(1), 2, "Bewertung")
	p.conquer(1, 1)
	check_equal(p.best_rating(1), 2, "Bestwert bleibt")
	check_equal(p.next_mission_id(), 2, "nächstes Ziel")
	check(p.has_started() and not p.is_complete(), "begonnen, nicht fertig")
	var q := CampaignProgress.new(ids, TMP_PROGRESS)
	check(q.is_conquered(1) and q.is_unlocked(2), "Roundtrip")
	check_equal(q.best_rating(1), 2, "Bewertung gespeichert")
	check_equal(q.highest_unlocked_id(), 2, "höchste freigeschaltete Mission")
	q.reset()
	check(not q.has_started() and not q.is_conquered(1), "zurückgesetzt")
	_remove(TMP_PROGRESS)


func test_campaign_codes() -> void:
	_remove(TMP_PROGRESS)
	var ids: Array[int] = [1, 2, 3, 4, 5]
	var p := CampaignProgress.new(ids, TMP_PROGRESS)
	check_equal(p.code_for(3), MissionCodes.code_for_mission(3), "Code")
	check_equal(p.try_redeem_code("nope"), ProgressPort.NO_MISSION, "ungültig")
	check_equal(p.try_redeem_code(p.code_for(4)), 4, "Code einlösen")
	check(p.is_conquered(1) and p.is_conquered(3) and not p.is_conquered(4), "Vorgänger erobert")
	check(p.is_unlocked(4) and not p.is_unlocked(5), "Mission 4 frei")
	p.conquer(4, 3)
	check(p.is_unlocked(5), "Mission 5 nach Eroberung von 4 frei")
	for id in ids:
		p.conquer(id, 1)
	check(p.is_complete(), "Kampagne komplett")
	_remove(TMP_PROGRESS)


func test_invalid_value_keeps_previous_value() -> void:
	var variants: Array[SettingsPort] = [SettingsPort.new(), Settings.new(TMP)]
	for s in variants:
		s.difficulty = "hard"
		s.difficulty = "nonsense"
		check_equal(s.difficulty, "hard", "ungültige Schwierigkeit lässt den bisherigen Wert stehen")
		s.game_speed = 1.5
		s.game_speed = 3.0
		check_equal(s.game_speed, 1.5, "ungültiges Tempo lässt den bisherigen Wert stehen")
		s.voice_enabled = false
		s.set_value(SettingsPort.VOICE_ENABLED, "ja")
		check_equal(s.voice_enabled, false, "falscher Typ lässt den bisherigen Wert stehen")
		s.master = 0.25
		s.set_value(SettingsPort.MASTER, "laut")
		check_equal(s.master, 0.25, "Text statt Zahl lässt den bisherigen Wert stehen")
	_remove(TMP)


func test_coerce_checks_key_and_try_coerce_reports_invalid() -> void:
	check_equal(SettingsPort.try_coerce(SettingsPort.DIFFICULTY, "nonsense"), null, "ungültig → null")
	check_equal(SettingsPort.try_coerce(SettingsPort.MASTER, 5), 1.0, "Zahl wird geklemmt")
	check_equal(SettingsPort.coerce(SettingsPort.DIFFICULTY, "nonsense"), "normal", "coerce: ungültig → Standard (Laden)")
	check_equal(SettingsPort.coerce("gibt_es_nicht", 1), null, "coerce: unbekannter Schlüssel → null")
	check_equal(SettingsPort.try_coerce("gibt_es_nicht", 1), null, "try_coerce: unbekannter Schlüssel → null")
