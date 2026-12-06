class_name SimHelpers
extends RefCounted
## Gemeinsame Hilfen für Sim-Tests: flache Testwelt, Zeitvorlauf, Geländemalen.


## Flache, komplett begehbare Welt mit zwei verfeindeten Spielern und voll erkundetem Nebel.
static func create_test_world(credits := 10000.0, w := 32, h := 32) -> SimWorld:
	var map := GameMap.new(w, h, "desert", 1)
	map.terrain.fill(TerrainDefs.GROUND)
	map.zones = [{ "x": 5, "y": 5, "radius": 4 }, { "x": w - 6, "y": h - 6, "radius": 4 }]
	var world := SimWorld.new(map, 42)
	world.add_player({ "name": "A", "faction": "alliance", "color": "blue", "isHuman": true, "team": 0, "credits": credits })
	world.add_player({ "name": "B", "faction": "vorg", "color": "red", "team": 1, "credits": credits })
	for p in world.players:
		p.fog.explored.fill(1)
	return world


## Lässt die Welt `seconds` Spielzeit laufen.
static func run(world: SimWorld, seconds: float) -> void:
	for i in roundi(seconds * 60.0):
		world.step()


static func paint(world: SimWorld, x0: int, y0: int, x1: int, y1: int, terrain: int) -> void:
	for y in range(y0, y1 + 1):
		for x in range(x0, x1 + 1):
			world.map.terrain[world.map.idx(x, y)] = terrain
	world.pathfinder.rebuild_components()


static func event_types(events: Array[Dictionary]) -> Dictionary:
	var out := {}
	for e in events:
		out[String(e["type"])] = true
	return out
