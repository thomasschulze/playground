class_name MissionSetup
extends RefCounted
## Baut aus einer Missionsdefinition eine spielbereite Welt (Port von MissionSetup.js).

const DIFFICULTY_SEED := { "easy": 11, "normal": 23, "hard": 37 }
const HUMAN_CREDIT_BONUS := { "easy": 1500, "normal": 0, "hard": -500 }


## `def`: Eintrag aus MissionDefs.MISSIONS; `opts`: `{difficulty?: String, aiForHuman?: bool}`.
static func create_mission_world(def: Dictionary, opts: Dictionary = {}) -> SimWorld:
	var difficulty: String = opts.get("difficulty", "normal")
	var map := MapFactory.build_map(def)
	var seed_value := Rng.mix_seed(int(def["seed"]), int(DIFFICULTY_SEED.get(difficulty, 1)))
	var world := SimWorld.new(map, seed_value, difficulty)
	var alliance: Dictionary = FactionDefs.FACTIONS["alliance"]
	world.add_player({
		"name": alliance["name"], "faction": "alliance", "color": alliance["color"], "isHuman": true, "team": 0,
		"credits": maxi(1000, int(def["startCredits"]) + int(HUMAN_CREDIT_BONUS.get(difficulty, 0))),
		"tech": def.get("tech"),
	})
	var enemies: Array = def["enemies"]
	for e: Dictionary in enemies:
		var faction: Dictionary = FactionDefs.FACTIONS[e["faction"]]
		world.add_player({
			"name": faction["name"], "faction": e["faction"], "color": e.get("color", faction["color"]),
			"team": e.get("team", 1), "credits": e["credits"], "tech": e.get("tech"),
			"incomeMul": AiProfile.make(difficulty, float(e["aggression"]))["income"],
		})
	_place_layout(world, 0, map.zones[0], def.get("preBuilt", []))
	_spawn_group(world, 0, map.zones[0], def.get("playerUnits", []))
	for k in enemies.size():
		var e: Dictionary = enemies[k]
		_place_layout(world, k + 1, map.zones[k + 1], e.get("preBuilt", []))
		_spawn_group(world, k + 1, map.zones[k + 1], e.get("units", []))
	var start_units: Array = def.get("startUnits", [])
	if not start_units.is_empty():
		var z: Dictionary = map.zones[0]
		world.dropships.launch(0, float(z["x"]) + 0.5, float(z["y"]) + 0.5, start_units)
	_spawn_beasts(world, int(def.get("beasts", 0)))
	world.mission_system = MissionSystem.new(world, def)
	for k in enemies.size():
		var e: Dictionary = enemies[k]
		world.controllers.append(AIController.new(world, k + 1, { "difficulty": difficulty, "aggression": float(e["aggression"]) }))
	if opts.get("aiForHuman", false):
		# vorsichtiger Stellvertreter für den Menschen: baut auf, verteidigt, greift nur mit großer Streitmacht an
		var overrides := { "firstWave": 420.0, "waveSize": 10, "waveGrowth": 2, "maxWave": 18, "turrets": 4, "maxArmy": 30 }
		world.controllers.append(AIController.new(world, 0, { "difficulty": "normal", "aggression": 0.4, "overrides": overrides }))
	world.economy.update_power()
	world.fog.recompute()
	for objective in world.mission.objectives:
		world.emit(Protocol.Event.MESSAGE_POSTED, { "text": objective["text"], "kind": Protocol.MessageKind.OBJECTIVE })
	return world


## Platziert vorgebaute (fertige) Strukturen um eine Zonenmitte und verschiebt blockierte.
static func _place_layout(world: SimWorld, owner: int, zone: Dictionary, layout: Array) -> void:
	for item: Dictionary in layout:
		var def: Dictionary = BuildingDefs.BUILDINGS[item["type"]]
		var size: Array = def["size"]
		var spot: Variant = _find_free_footprint(world, int(zone["x"]) + int(item["x"]), int(zone["y"]) + int(item["y"]), int(size[0]), int(size[1]))
		if spot == null:
			continue
		var pos: Vector2i = spot
		var b := world.add_building(item["type"], owner, pos.x, pos.y, true)
		if def.has("freeUnit"):
			world.production.spawn_from_building(b, def["freeUnit"])


## Nächste Ecke oben links innerhalb von 3 Feldern, an der ein w×h-Gebäude auf freiem bebaubarem Boden passt.
static func _find_free_footprint(world: SimWorld, tx: int, ty: int, w: int, h: int) -> Variant:
	var visit := func(x: int, y: int, _r: int) -> Variant:
		return Vector2i(x, y) if world.map.footprint_free(x, y, w, h) else null
	return Geometry.ring_search(tx, ty, 3, visit)


## Startarmee einer Zone, ringförmig um die Mitte verteilt (Flieger schweben, Bodeneinheiten suchen freie Felder).
static func _spawn_group(world: SimWorld, owner: int, zone: Dictionary, types: Array) -> void:
	var map := world.map
	for k in types.size():
		var type: String = types[k]
		var a := (float(k) / float(maxi(1, types.size()))) * PI * 2.0
		var air: bool = UnitDefs.UNITS[type]["move"] == "air"
		var r := 3.0 if air else 4.0
		var c := 0.0 if air else 0.5
		Spawning.spawn_unit_near(world, type, owner, float(zone["x"]) + c + cos(a) * r, float(zone["y"]) + c + sin(a) * r,
			6, func(i: int) -> bool: return map.building_at[i] != 0)


static func _spawn_beasts(world: SimWorld, count: int) -> void:
	var map := world.map
	var placed := 0
	var tries := 0
	while tries < 400 and placed < count:
		tries += 1
		var x := world.rng.int_range(2, map.w - 3)
		var y := world.rng.int_range(2, map.h - 3)
		var i := map.idx(x, y)
		if not map.is_passable(i, &"beast"):
			continue
		var near_zone := false
		for z in map.zones:
			if Geometry.distance(z["x"], z["y"], x, y) < float(z["radius"]) + 8.0:
				near_zone = true
				break
		if near_zone:
			continue
		world.add_unit("beast", Const.NEUTRAL, float(x) + 0.5, float(y) + 0.5)
		placed += 1
