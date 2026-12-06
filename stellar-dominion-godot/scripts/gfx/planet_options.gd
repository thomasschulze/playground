class_name PlanetOptions
extends RefCounted
## Optionen eines `PlanetSprite`: Startwert des Geländemusters, Wolken und Atmosphärenrand.
## Ohne Angabe gelten die Vorgaben des Bioms (eigener Startwert, Wolken nur bei Dschungel/Eis/Gift) und eine sichtbare Atmosphäre.

## Wolken: Vorgabe des Bioms, immer oder nie.
enum Clouds { BIOME_DEFAULT, ON, OFF }

## Startwert des Musters; `BIOME_SEED` = der feste Wert des Bioms
const BIOME_SEED := -1

var seed_value: int = BIOME_SEED
var clouds: Clouds = Clouds.BIOME_DEFAULT
var atmosphere: bool = true


## Optionen mit eigenem Startwert (die Szenen wählen `mission_id * 13`).
static func with_seed(value: int) -> PlanetOptions:
	var o := PlanetOptions.new()
	o.seed_value = value
	return o
