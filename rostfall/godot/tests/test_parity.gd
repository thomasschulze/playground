extends TestCase
## Paritäts-Checkliste (docs/GODOT_MIGRATION.md §10) als Test: Jeder Punkt wird gegen Daten und Spielkern geprüft.
## Verhalten, das andere Tests schon abdecken (Golden-Playthrough, Level-Goldens, Heldenbild, UI), wird hier nur gezählt,
## nicht wiederholt. Die Zahlen sind die der JS-Version – ändern sie sich absichtlich, muss die Checkliste mit.

const ClassTable = preload("res://scripts/data/classes.gd")
const SkillTable = preload("res://scripts/data/skills.gd")
const DungeonTable = preload("res://scripts/data/dungeons.gd")
const EnemyTable = preload("res://scripts/data/enemies.gd")
const StatusTable = preload("res://scripts/data/status.gd")
const ItemTable = preload("res://scripts/data/items.gd")
const QuestTable = preload("res://scripts/data/quests.gd")
const DifficultyTable = preload("res://scripts/data/difficulties.gd")

const ACTIONS := [
	"move_n", "move_s", "move_w", "move_e", "move_nw", "move_ne", "move_sw", "move_se",
	"skill_1", "skill_2", "skill_3", "skill_4", "skill_5", "skill_6",
	"wait", "interact", "rest", "auto_explore", "quick_heal", "pickup", "toggle_inventory", "toggle_character", "toggle_quests", "menu",
]


func _new_game(cls: String, difficulty := "normal") -> Game:
	var g := Game.new()
	g.new_game({"classId": cls, "name": "Test", "difficulty": difficulty, "seed": 4242})
	return g


func test_classes_and_skills() -> void:
	check_equal(ClassTable.CLASSES.size(), 3, "3 Klassen")
	var targets := {}
	for cid: String in ClassTable.CLASSES:
		var ids: Array = ClassTable.CLASSES[cid]["skills"]
		check_equal(ids.size(), 6, "%s hat 6 Fertigkeiten" % cid)
		var prev := 0
		for sid: String in ids:
			var s: Dictionary = SkillTable.SKILLS[sid]
			check_equal(s["cls"], cid, "%s gehört zu %s" % [sid, cid])
			check(s["level"] >= 1 and s["level"] <= 10, "%s: Stufe 1–10" % sid)
			check(s["level"] >= prev, "%s: Fertigkeiten nach Stufe geordnet" % sid)
			prev = s["level"]
			targets[s["target"]] = true
	for t in ["self", "enemy", "tile", "line"]:
		check(targets.has(t), "Zielart %s kommt vor" % t)


func test_dungeons_and_bosses() -> void:
	check_equal(DungeonTable.DUNGEONS.size(), 3, "3 Dungeons")
	var floors := 0
	for d: String in DungeonTable.DUNGEONS:
		floors += int(DungeonTable.DUNGEONS[d]["floors"])
		check(EnemyTable.ENEMIES.has(DungeonTable.DUNGEONS[d]["boss"]), "%s: Boss existiert" % d)
	check_equal(floors, 8, "8 Ebenen")
	var g := _new_game("brecher")
	check_equal(g.level.id, "lager", "Spiel beginnt im Lager")
	g.enter_level("ruinen:0")
	check(g.level.id == "ruinen:0", "Betreten der Ruinen")
	g.enter_level("lager")
	check_equal(g.level.id, "lager", "Rückkehr ins Lager")


func test_enemy_roster() -> void:
	var normal := 0
	var bosses := 0
	var ai_types := {}
	for id: String in EnemyTable.ENEMIES:
		var e: Dictionary = EnemyTable.ENEMIES[id]
		ai_types[e["ai"]] = true
		if e["ai"] == "boss":
			bosses += 1
		else:
			normal += 1
	check_equal(bosses, 3, "3 Bosse")
	check_equal(normal, 13, "12 Normaltypen + beschworene Minidrohne")
	for t in ["melee", "ranged", "charger", "caster", "swarm", "boss"]:
		check(ai_types.has(t), "KI-Typ %s vorhanden" % t)


func test_status_effects_have_icons() -> void:
	check_equal(StatusTable.STATUS.size(), 10, "10 Statuseffekte")
	for id in ["blutung", "gift", "brennen", "virus", "betaeubt", "verlangsamt"]:
		check(StatusTable.STATUS.has(id), "Status %s" % id)
	var atlas := ArtAtlas.new()
	for id: String in StatusTable.STATUS:
		check(atlas.status_icon(id) != null, "Icon für Status %s" % id)
	for sid: String in SkillTable.SKILLS:
		check(atlas.skill_icon(SkillTable.SKILLS[sid]["icon"]) != null, "Icon für Fertigkeit %s" % sid)


func test_loot_tables() -> void:
	check_equal(ItemTable.RARITY.size(), 5, "5 Seltenheiten")
	check_equal(ItemTable.RARITY[4]["name"], "Relikt", "Höchste Seltenheit")
	check(ItemTable.AFFIXES.size() >= 10, "Affixe vorhanden")
	check_equal(ItemTable.RELIC_NAMES.size(), 6, "Relikt-Namen je Waffen-/Rüstungsart")
	check_equal(ItemTable.SLOT_NAMES.size(), 7, "7 Ausrüstungsplätze")
	check_equal(Loot.INV_CAP, 32, "Rucksack fasst 32")
	var g := _new_game("spaeher")
	var rare := Loot.make_item("revolver", {"rng": g.rng, "rarity": 4})
	check(rare.has("name") and rare["rarity"] == 4, "Relikt lässt sich erzeugen")


func test_inventory_and_equipment_rules() -> void:
	var g := _new_game("brecher")
	var p := g.player
	for slot in ["weapon", "offhand", "body", "feet"]:
		check(p.equipment.get(slot) != null, "Startausrüstung %s" % slot)
	# Rucksack füllen: nichts geht verloren, Überlauf fällt vor die Füße
	var before := p.inventory.size()
	var refused := 0
	for i in 40:
		var gear: Variant = Loot.random_gear(g.rng, 1)
		if gear != null and not Loot.add_to_inventory(p.inventory, gear):
			refused += 1
	check_equal(p.inventory.size(), Loot.INV_CAP, "Rucksack ist bei 32 voll")
	check(refused > 0 and p.inventory.size() >= before, "Voller Rucksack lehnt ab")
	# Fallenlassen
	var it: Dictionary = p.inventory[0]
	check(g.drop_item(it["uid"]), "Fallenlassen")
	check(g.find_item(it["uid"]) == null, "Gegenstand liegt nicht mehr im Rucksack")


func test_npc_services() -> void:
	check_equal(QuestTable.NPCS.size(), 6, "6 NPCs")
	check_equal(QuestTable.QUESTS.size(), 6, "6 Quests")
	var g := _new_game("brecher")
	var sv := Services.new(g)
	g.player.gold = 5000
	# Händler: Kauf und Verkauf
	var stock := sv.stock()
	check(stock["consumables"].size() > 0 and stock["gear"].size() > 0, "Händler hat Sortiment")
	var buy_item: Dictionary = stock["consumables"][0]
	check(sv.buy(buy_item["uid"]), "Kauf")
	var mine: Dictionary = g.player.inventory[g.player.inventory.size() - 1]
	var gold := g.player.gold
	check(sv.sell(mine["uid"], 1), "Verkauf")
	check(g.player.gold > gold, "Verkauf bringt Schrauben")
	# Schmied: +1 bis +5, dann Schluss
	var steps := 0
	while sv.upgrade("weapon"):
		steps += 1
		if steps > 10:
			break
	check_equal(steps, 5, "Schmied: genau +5")
	# Heiler und Rast
	g.player.hp = 1
	g.player.gold = 5000
	g.player.level = 8
	check(sv.heal(), "Heiler")
	check_equal(g.player.hp, g.player.max_hp, "Heiler heilt voll")
	g.player.hp = 1
	check(sv.rest(), "Rast")
	check_equal(g.player.hp, g.player.max_hp, "Rast heilt voll")
	# Quests
	var q := QuestLog.new(g)
	var first: String = QuestTable.QUESTS.keys()[0]
	check(q.accept(first), "Quest annehmen")
	check_equal(q.status(first), "active", "Quest aktiv")


func test_difficulties_death_and_victory() -> void:
	check_equal(DifficultyTable.DIFFICULTIES.keys(), ["entspannt", "normal", "hart"], "3 Schwierigkeiten")
	for d: String in DifficultyTable.DIFFICULTIES:
		var g := _new_game("brecher", d)
		g.player.gold = 1000
		var emitted := {"over": 0, "respawn": 0, "win": 0}
		g.events.gameover.connect(func(_p: Dictionary) -> void: emitted["over"] += 1)
		g.events.respawn.connect(func(_p: Dictionary) -> void: emitted["respawn"] += 1)
		g.events.victory.connect(func(_p: Dictionary) -> void: emitted["win"] += 1)
		g.on_player_death()
		check_equal(g.mode, "dead", "%s: Game Over" % d)
		g.respawn()
		check_equal(g.mode, "play", "%s: Respawn" % d)
		var loss := floori(1000.0 * float(DifficultyTable.DIFFICULTIES[d]["goldLoss"]))
		check_equal(g.player.gold, 1000 - loss, "%s: Goldverlust" % d)
		check_equal(g.level.id, "lager", "%s: Respawn im Lager" % d)
		g.enter_level("kern:1")
		var boss: Actor = null
		for a in g.level.actors:
			if a.tpl == "boss_mama":
				boss = a
		check(boss != null, "%s: MAMA im Kern" % d)
		if boss != null:
			g.on_boss_defeated(boss)
			check_equal(g.mode, "victory", "%s: Sieg" % d)
		check_equal(emitted["over"], 1, "gameover-Signal")
		check_equal(emitted["respawn"], 1, "respawn-Signal")
		check_equal(emitted["win"], 1, "victory-Signal")


func test_autoexplore_and_travel() -> void:
	var g := _new_game("spaeher")
	g.enter_level("ruinen:0")
	var steps := 0
	while steps < 400 and g.mode == "play":
		var r := g.explore_step()
		steps += 1
		if r != "ok" and r != "continue":
			break
	check(steps > 5, "Auto-Erkunden läuft mehrere Schritte (%d)" % steps)
	var target: Variant = null
	for dx in range(-6, 7):
		if g.level.is_walkable(g.player.x + dx, g.player.y) and dx != 0 and g.level.is_explored_at(g.player.x + dx, g.player.y):
			target = Vector2i(g.player.x + dx, g.player.y)
			break
	if target != null:
		check(g.start_travel(target.x, target.y), "Reisen per Klick startet")
	var turn_before: int = g.stats["turns"]
	check(g.wait(), "Warten")
	check_equal(int(g.stats["turns"]), turn_before + 1, "Warten kostet einen Zug")


func test_input_actions_complete() -> void:
	for a in ACTIONS:
		check(InputMap.has_action(a), "Eingabeaktion %s" % a)


func test_audio_assets_cover_all_biomes() -> void:
	for biome in ["lager", "ruinen", "fabrik", "kern"]:
		for i in 5:
			check(ResourceLoader.exists("res://assets/generated/audio/music/pad_%s_%d.wav" % [biome, i]), "Pad %s %d" % [biome, i])
			check(ResourceLoader.exists("res://assets/generated/audio/music/arp_%s_%d.wav" % [biome, i]), "Arp %s %d" % [biome, i])


## Zielmodus: Fertigkeit mit Zielfeld zeigt die gültigen Felder und hat einen Flächenradius für die Vorschau; Esc bricht ab.
func test_targeting_mode_shows_valid_tiles_and_aoe_radius() -> void:
	var main: Node = (load("res://scripts/presentation/main.tscn") as PackedScene).instantiate()
	main.start_args = {"class": "spaeher", "seed": "42", "save_path": "user://test_parity_save.json", "options_path": "user://test_parity_options.json"}
	tree.root.add_child(main)
	var g: Game = main.game
	g.player.level = 10
	g.enter_level("ruinen:0", "stairs", "lager")
	var state: OverlayState = main.overlay_state
	main.input.begin_skill("sperrfeuer")
	check(main.input.is_targeting(), "Zielmodus aktiv")
	check(state.valid.size() > 0, "Gültige Zielfelder werden markiert (%d)" % state.valid.size())
	var area := GridOps.area_tiles(g.player.x, g.player.y, int(SkillTable.SKILLS["sperrfeuer"]["aoe"]))
	check_equal(area.size(), 9, "3×3-Fläche für Sperrfeuer")
	main.input.cancel_targeting()
	check(not main.input.is_targeting(), "Abbrechen beendet den Zielmodus")
	main.queue_free()
	tree.root.remove_child(main)
	main.free()
	for p in ["user://test_parity_save.json", "user://test_parity_options.json"]:
		if FileAccess.file_exists(p):
			DirAccess.remove_absolute(p)
