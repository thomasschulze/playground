class_name Spawning
extends RefCounted
## Der eine Weg, wie neue Einheiten ins Spiel kommen (Fabriken, Landungsschiffe, Missionsaufbau).


## Luftheinheiten erscheinen bei (x, y), Bodeneinheiten auf dem nächsten freien Feld ihrer Bewegungsklasse.
## `reject`: Callable(tile_index) -> bool für zu überspringende Felder. Ein neuer Ernter beginnt sofort zu ernten.
## Liefert null, wenn kein freies Feld gefunden wurde.
static func spawn_unit_near(world: SimWorld, type: String, owner: int, x: float, y: float, radius: int = 6, reject: Callable = Callable()) -> Unit:
	var def: Dictionary = UnitDefs.UNITS[type]
	var unit: Unit
	if def["move"] == "air":
		unit = world.add_unit(type, owner, x, y)
	else:
		var tile := Navigation.nearest_free_tile(world, x, y, StringName(def["move"]), radius, reject)
		if tile < 0:
			return null
		var at := world.map.tile_center(tile)
		unit = world.add_unit(type, owner, at.x, at.y)
	if unit.is_harvester:
		world.harvesting.activate(unit)
	return unit
