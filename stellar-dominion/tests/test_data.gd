extends TestCase
## Vollständigkeit der generierten Data-Tabellen gegen den JS-Dump (tests/golden/data_dump.json).

const DUMP_PATH := "res://tests/golden/data_dump.json"


func test_warn_once_reports_each_key_once() -> void:
	var w := WarnOnce.new()
	check(w.first("a") and not w.first("a") and w.first("b"), "first: nur beim ersten Mal wahr")
	check(w.warn("c", "Testwarnung (erwartet)") and not w.warn("c", "Testwarnung (erwartet)"), "warn: einmal je Schlüssel")
	check(w.error("d", "Testfehler (erwartet)") and not w.error("d", "Testfehler (erwartet)"), "error: einmal je Schlüssel")
	check_equal(w.keys(), ["a", "b", "c", "d"] as Array[String], "keys in Reihenfolge der ersten Meldung")


func _dump() -> Dictionary:
	var parsed: Variant = JSON.parse_string(FileAccess.get_file_as_string(DUMP_PATH))
	check(parsed is Dictionary, "data_dump.json lesbar")
	return parsed if parsed is Dictionary else {}


## Tiefer Vergleich; Zahlen gelten als gleich, wenn der Wert gleich ist (int vs. float egal).
static func deep_diff(a: Variant, b: Variant, path := "") -> String:
	if (a is int or a is float) and (b is int or b is float):
		return "" if is_equal_approx(float(a), float(b)) else "%s: %s != %s" % [path, a, b]
	if a is Dictionary and b is Dictionary:
		var da: Dictionary = a
		var db: Dictionary = b
		for k: Variant in da:
			if not db.has(k):
				return "%s: Schlüssel %s fehlt im Dump" % [path, k]
		for k: Variant in db:
			if not da.has(k):
				return "%s: Schlüssel %s fehlt in GDScript" % [path, k]
			var d := deep_diff(da[k], db[k], "%s/%s" % [path, k])
			if d != "":
				return d
		return ""
	if a is Array and b is Array:
		var aa: Array = a
		var ab: Array = b
		if aa.size() != ab.size():
			return "%s: Länge %d != %d" % [path, aa.size(), ab.size()]
		for i in aa.size():
			var d := deep_diff(aa[i], ab[i], "%s[%d]" % [path, i])
			if d != "":
				return d
		return ""
	return "" if str(a) == str(b) and typeof(a) == typeof(b) else "%s: %s != %s" % [path, var_to_str(a), var_to_str(b)]


func test_tables_match_js_dump() -> void:
	var dump := _dump()
	var tables := {
		"UNITS": UnitDefs.UNITS, "BUILDINGS": BuildingDefs.BUILDINGS,
		"PRODUCTION_CATEGORIES": BuildingDefs.PRODUCTION_CATEGORIES,
		"WARHEAD_VS_ARMOR": WeaponDefs.WARHEAD_VS_ARMOR, "WEAPONS": WeaponDefs.WEAPONS,
		"TERRAIN_INFO": TerrainDefs.TERRAIN_INFO, "RESOURCE_MAX": TerrainDefs.RESOURCE_MAX,
		"BIOMES": BiomeDefs.BIOMES, "TEAM_COLORS": FactionDefs.TEAM_COLORS, "FACTIONS": FactionDefs.FACTIONS,
		"GAME_SPEEDS": OptionDefs.GAME_SPEEDS, "DIFFICULTIES": OptionDefs.DIFFICULTIES,
		"SPEED_LABELS": OptionDefs.SPEED_LABELS, "MISSIONS": MissionDefs.MISSIONS,
	}
	check_equal(tables.size(), dump.size(), "Anzahl der Tabellen")
	for name: String in dump:
		if not check(tables.has(name), "Tabelle %s fehlt" % name):
			continue
		var d := deep_diff(tables[name], dump[name], name)
		check(d == "", d)


func test_counts() -> void:
	check_equal(UnitDefs.UNITS.size(), 12, "Einheitentypen")
	check_equal(BuildingDefs.BUILDINGS.size(), 14, "Gebäudetypen")
	check_equal(WeaponDefs.WEAPONS.size(), 10, "Waffen")
	check_equal(MissionDefs.MISSIONS.size(), 8, "Missionen")
	check_equal(MissionDefs.mission_by_id(8)["planet"], "Vorg Prime", "mission_by_id")
	check(MissionDefs.mission_by_id(99).is_empty(), "unbekannte Mission")


func test_protocol() -> void:
	check_equal(Protocol.EVENT_TYPES.size(), 30, "Ereignistypen")
	check(Protocol.is_event_type(&"unitDied"), "bekannter Typ")
	check(not Protocol.is_event_type(&"nope"), "unbekannter Typ")
	check_equal(Protocol.EVENT_TYPES.size(), Protocol.EVENT_TYPES.duplicate().reduce(func(acc: Dictionary, t: StringName) -> Dictionary:
		acc[t] = true
		return acc, {}).size(), "keine Duplikate")
	check_equal(Const.TICK_DT, 1.0 / 60.0, "TICK_DT")


func test_golden_files_exist() -> void:
	for n in range(1, 9):
		var path := "res://tests/golden/mission_%d.json" % n
		if not check(FileAccess.file_exists(path), "%s fehlt" % path):
			continue
		var g: Variant = JSON.parse_string(FileAccess.get_file_as_string(path))
		check(g is Dictionary and g.has("map") and g.has("samples"), "%s lesbar" % path)
		check_equal((g["samples"] as Array).size(), 180, "Samples M%d" % n)


func test_mission_info_mirrors_definitions() -> void:
	var all := MissionInfo.build_all()
	check_equal(all.size(), MissionDefs.MISSIONS.size(), "alle Missionen")
	for i in all.size():
		var info := all[i]
		var def: Dictionary = MissionDefs.MISSIONS[i]
		check(info.def == def, "Mission %d: rohe Definition bleibt erhalten" % info.id)
		check_equal(info.id, int(def["id"]), "Id")
		check_equal(info.planet, def["planet"], "Planet")
		check_equal(info.title, def["title"], "Titel")
		check_equal(info.biome, def["biome"], "Biom")
		check_equal(info.biome_name, BiomeDefs.BIOMES[def["biome"]]["name"], "Biomname")
		check_equal(info.map_size, int(def["mapSize"]), "Kartengröße")
		check(is_equal_approx(info.galaxy_pos.x, float(def["galaxy"]["x"])) and is_equal_approx(info.galaxy_pos.y, float(def["galaxy"]["y"])), "Galaxielage")
		check_equal(info.briefing.size(), (def["briefing"] as Array).size(), "Briefingabsätze")
		check_equal(info.objective_texts.size(), (def["objectives"] as Array).size(), "Zieltexte")
		check_equal(info.enemy_names.size(), (def["enemies"] as Array).size(), "Gegnernamen")
	check_equal(all[0].enemy_names[0], "Kael", "Kurzname der Fraktion")
	var survive := 0
	for info in all:
		survive += 1 if info.has_survive_objective else 0
	check(survive > 0, "mindestens eine Überlebensmission")
