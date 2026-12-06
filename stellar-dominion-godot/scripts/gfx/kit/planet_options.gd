class_name PlanetOptions
extends RefCounted
## Optionen eines `PlanetSprite`: Startwert des Geländemusters, Wolken und Atmosphärenrand.
## Ohne Angabe gelten die Vorgaben des Bioms (eigener Startwert, Wolken nur bei Dschungel/Eis/Gift) und eine sichtbare Atmosphäre.

## Wolken: Vorgabe des Bioms, immer oder nie.
enum Clouds { BIOME_DEFAULT, ON, OFF }

## Platzhalter für `seed_value`: der feste Startwert des Bioms (`PlanetSprite.BIOME_SEEDS`) gilt.
const USE_BIOME_SEED := -1

var seed_value: int = USE_BIOME_SEED
var clouds: Clouds = Clouds.BIOME_DEFAULT
var atmosphere: bool = true


## Faktor, der aus der Missionsnummer den Startwert des Planetenmusters macht (die einzige Stelle, die ihn kennt).
const MISSION_SEED_FACTOR := 13


## Optionen mit eigenem Startwert.
static func with_seed(value: int) -> PlanetOptions:
	var o := PlanetOptions.new()
	o.seed_value = value
	return o


## Optionen des Planeten einer Mission: Galaxie, Missionswahl, Briefing, Landung, Nachbesprechung und Abspann zeigen
## denselben Planeten (Startwert `mission_id * 13`).
static func for_mission(mission_id: int) -> PlanetOptions:
	return with_seed(mission_id * MISSION_SEED_FACTOR)
