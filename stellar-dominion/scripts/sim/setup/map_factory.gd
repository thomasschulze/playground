class_name MapFactory
extends RefCounted
## Baut die Karte einer Mission. Sie hängt nur von `seed`, `mapSize`, `biome` und den Startecken ab,
## nicht vom Schwierigkeitsgrad (Voraussetzung für das Backen des Terrains pro Mission).


## Startzonen der Mission: `[{x, y, radius}]`, Spieler zuerst.
static func zones_for(def: Dictionary) -> Array:
	var size: int = def["mapSize"]
	var specs: Array = [{ "corner": def["playerStart"], "radius": float(def.get("playerZoneRadius", 7.5)) }]
	for e: Dictionary in def["enemies"]:
		specs.append({ "corner": e["startCorner"], "radius": float(e.get("zoneRadius", 7.5)) })
	var zones: Array = []
	for z: Dictionary in specs:
		var radius: float = z["radius"]
		var c := Zones.zone_center(z["corner"], size, size, ceili(radius) + 2)
		zones.append({ "x": c.x, "y": c.y, "radius": radius })
	return zones


static func build_map(def: Dictionary) -> GameMap:
	var spec := {
		"w": def["mapSize"], "h": def["mapSize"], "biome": def["biome"], "seed": def["seed"],
		"zones": zones_for(def),
		"extraFields": def.get("extraFields"), "fieldRichness": def.get("fieldRichness", 1.0),
	}
	return MapGenerator.new(spec).generate()
