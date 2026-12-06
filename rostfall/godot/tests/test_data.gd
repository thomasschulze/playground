extends TestCase
## Generierte Datentabellen (scripts/data/*.gd) und handübertragene Funktionen.

const Classes = preload("res://scripts/data/classes.gd")
const Enemies = preload("res://scripts/data/enemies.gd")
const Items = preload("res://scripts/data/items.gd")
const Skills = preload("res://scripts/data/skills.gd")
const Tiles = preload("res://scripts/data/tiles.gd")
const Dungeons = preload("res://scripts/data/dungeons.gd")
const Quests = preload("res://scripts/data/quests.gd")
const Difficulties = preload("res://scripts/data/difficulties.gd")
const Status = preload("res://scripts/data/status.gd")


func test_xp_for_level() -> void:
	var expected: Array = Golden.load_json("misc")["xpForLevel"]
	for i in expected.size():
		check_equal(Progression.xp_for_level(i + 1), Golden.i(expected[i]), "xp_for_level(%d)" % (i + 1))
	check_equal(Classes.MAX_LEVEL, Progression.MAX_LEVEL, "MAX_LEVEL")


func test_table_sizes() -> void:
	check_equal(Classes.CLASSES.size(), 3, "3 Klassen")
	check_equal(Skills.SKILLS.size(), 18, "18 Fertigkeiten")
	check_equal(Enemies.ENEMIES.size(), 16, "12 Gegner + 3 Bosse + Minidrohne")
	check_equal(Quests.QUESTS.size(), 6, "6 Quests")
	check_equal(Quests.NPCS.size(), 6, "6 NPCs")
	check_equal(Dungeons.DUNGEONS.size(), 3, "3 Dungeons")
	check_equal(Difficulties.DIFFICULTIES.size(), 3, "3 Schwierigkeiten")
	check_equal(Status.STATUS.size(), 10, "10 Statuseffekte")
	check_equal(Items.RARITY.size(), 5, "5 Seltenheiten")
	check_equal(Tiles.TILE_DEFS.size(), 23, "23 Geländetypen")


func test_types_are_preserved() -> void:
	check(Classes.CLASSES["brecher"]["stats"]["str"] is int, "ganze Zahlen bleiben int")
	check(Classes.CLASSES["brecher"]["perLevel"]["agi"] is float, "Dezimalzahlen bleiben float")
	check_equal(Tiles.T["TREPPE_AB"], 11, "T.TREPPE_AB")
	check_equal(Tiles.TILE_DEFS[11]["stairs"], "down", "Int-Schlüssel in TILE_DEFS")


func test_references_are_consistent() -> void:
	for id in Classes.CLASSES:
		for skill in Classes.CLASSES[id]["skills"]:
			check(Skills.SKILLS.has(skill), "Fertigkeit %s von %s existiert" % [skill, id])
		for slot in ["weapon", "offhand", "body", "head", "feet"]:
			var item: Variant = Classes.CLASSES[id][slot]
			check(item == null or Items.BASES.has(item), "Startausrüstung %s existiert" % item)
	for id in Dungeons.DUNGEONS:
		check(Enemies.ENEMIES.has(Dungeons.DUNGEONS[id]["boss"]), "Boss von %s existiert" % id)
		check(Enemies.SPAWN_POOLS.has(Dungeons.DUNGEONS[id]["ambient"]), "Spawnpool %s existiert" % id)
	for id in Quests.QUESTS:
		check(Quests.NPCS.has(Quests.QUESTS[id]["giver"]), "Questgeber von %s existiert" % id)
