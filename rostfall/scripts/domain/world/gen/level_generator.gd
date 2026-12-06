class_name LevelGenerator
extends RefCounted
## Erzeugt ein Level anhand seiner ID: "lager" oder "<dungeon>:<etage>" (src/world/gen/index.js).

const DungeonTable = preload("res://scripts/data/dungeons.gd")
const QuestTable = preload("res://scripts/data/quests.gd")
const T = preload("res://scripts/data/tiles.gd").T


## seed_value und rng stammen vom Spiel (`game.seed`, `game.rng`); der Aufruf zieht für Dungeons genau einen Wert aus dem RNG.
## boss_killed: Dictionary Boss-ID → true.
static func generate(id: String, seed_value: int, rng: Rng, boss_killed: Dictionary) -> Level:
	if id == "lager":
		var town := TownGen.generate(seed_value)
		town.area_level = 1
		for n in town.meta["npcs"]:
			town.add_actor(Entities.make_npc(n["id"], QuestTable.NPCS[n["id"]], n["x"], n["y"]))
		town.meta["safe"] = true
		return town
	var parts := id.split(":")
	var dk: String = parts[0]
	var spec: Dictionary = DungeonTable.DUNGEONS[dk]
	var floor_no := int(parts[1])
	var last := floor_no == int(spec["floors"]) - 1
	var level_seed := JsMath.u32(seed_value * 31 + dk.length() * 977 + floor_no * 7919 + int(floor(rng.next() * 1e6)))
	var res: Dictionary
	if spec["gen"] == "cave":
		res = CaveGen.generate(id, spec["name"], spec["w"], spec["h"], floor_no, level_seed, spec["ambient"])
	else:
		var kern := dk == "kern"
		res = RoomsGen.generate({
			"id": id, "name": spec["name"], "w": spec["w"], "h": spec["h"], "depth": floor_no, "seed": level_seed, "biome": spec["ambient"],
			"floorTile": T["TECHBODEN"] if kern else (T["GITTERROST"] if floor_no == 1 else T["BETON"]),
			"altFloor": T["FLIESEN"] if kern else (T["BETON"] if floor_no == 1 else T["GITTERROST"]),
			"wallTile": T["SERVERWAND"] if kern else T["METALLWAND"],
			"bossRoom": last,
		})
	var L: Level = res["level"]
	L.area_level = int(spec["base"]) + floor_no
	L.floor_name = spec["floorNames"][floor_no]
	L.name = spec["name"]
	Populate.run(L, res, {"spec": spec, "dk": dk, "floor": floor_no, "last": last, "boss_killed": boss_killed})
	return L
