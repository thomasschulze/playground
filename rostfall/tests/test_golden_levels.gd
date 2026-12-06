extends TestCase
## Alle Level der Seeds 777 und 1234 (plus Variante mit besiegten Bossen) müssen mit den Golden-Dumps aus der JS-Version übereinstimmen.

const LEVEL_IDS := ["lager", "ruinen:0", "ruinen:1", "ruinen:2", "fabrik:0", "fabrik:1", "fabrik:2", "kern:0", "kern:1"]


func _check_dump(expected: Dictionary, L: Level, label: String) -> void:
	var actual := LevelDump.of(L)
	# Einzelfelder zuerst, damit Fehlermeldungen kurz bleiben
	for key in ["id", "name", "biome", "w", "h", "depth", "seed", "areaLevel", "floorName", "nextId", "spawn", "stairs", "zones", "meta"]:
		var d := DeepCompare.diff(expected[key], actual[key], key)
		check(d == "", "%s: %s" % [label, d])
	for key in ["tiles", "variant", "props", "lights", "items", "actors"]:
		var d := DeepCompare.diff(expected[key], actual[key], key)
		check(d == "", "%s: %s" % [label, d])


func test_levels_match_golden() -> void:
	for seed_value in [777, 1234]:
		var data: Dictionary = Golden.load_json("levels_%d" % seed_value)
		var rng := Rng.new(int(data["rngSeed"]))
		var boss_killed := {}
		for id in LEVEL_IDS:
			var L := LevelGenerator.generate(id, seed_value, rng, boss_killed)
			_check_dump(data["levels"][id], L, "Seed %d %s" % [seed_value, id])
		check_equal(rng.s, Golden.i(data["rngAfter"]), "RNG-Zustand nach allen Leveln, Seed %d" % seed_value)


func test_levels_with_dead_bosses() -> void:
	var data: Dictionary = Golden.load_json("levels_777_bossdead")
	var rng := Rng.new(int(data["rngSeed"]))
	var boss_killed := {"boss_abriss": true, "boss_werk": true, "boss_mama": true}
	for id in ["ruinen:2", "fabrik:2", "kern:1"]:
		var L := LevelGenerator.generate(id, 777, rng, boss_killed)
		_check_dump(data["levels"][id], L, "bossdead %s" % id)
		for a in L.actors:
			check(not a.boss, "kein Boss in %s, wenn er schon besiegt ist" % id)
