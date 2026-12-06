class_name UnitVisuals
extends RefCounted
## Visuelle Regeln pro Einheiten-/Gebäudetyp (Port von gfx/world/unitVisuals.js).
## Alles, was nicht aufgeführt ist, wird aus den Daten abgeleitet.

## Namen der Zeichner (Feld `drawer`); `UnitRenderer` ordnet jedem einen `EntityRenderer` zu.
const DRAWER_VEHICLE := "vehicle"
const DRAWER_INFANTRY := "infantry"
const DRAWER_BEAST := "beast"

const BOX_SMALL := { "w": 20, "h": 18, "top": 12 }
const BOX_LARGE := { "w": 24, "h": 22, "top": 14 }

const OVERRIDES := {
	"scout": { "barrel": 7 },
	"tank": { "barrel": 11 },
	"heavytank": { "barrel": 12, "box": BOX_LARGE },
	"artillery": { "barrel": 4 },
	"harvester": { "box": BOX_LARGE, "cargoGauge": true, "miningDust": true },
	"mcv": { "box": BOX_LARGE },
	"gunship": { "barrel": 9 },
	"beast": { "drawer": DRAWER_BEAST, "box": { "w": 26, "h": 26, "top": 14 }, "trailDust": false, "damageSmoke": false, "burrowDust": true },
	"dropship": { "box": { "w": 44, "h": 36, "top": 22 }, "damageSmoke": false, "thrusters": true },
}

const STRUCTURE_DEFAULT := { "barrel": 9, "glow": "", "chimney": SpriteBank.SmokeTone.SMOKE, "smokeOnlyWhileProducing": false }
const STRUCTURE_OVERRIDES := {
	"turret": { "barrel": 10 },
	"rturret": { "barrel": 7 },
	"citadel": { "barrel": 10 },
	"power": { "glow": "#b4f6fc", "chimney": SpriteBank.SmokeTone.CONCRETE },
	"factory": { "smokeOnlyWhileProducing": true },
}

static var _unit_cache: Dictionary = {}
static var _structure_cache: Dictionary = {}


## Felder: drawer (`DRAWER_*`), flying, barrel, box{w,h,top}, trailDust, damageSmoke,
## cargoGauge, thrusters, burrowDust, miningDust.
static func unit_visual(type: String) -> Dictionary:
	if _unit_cache.has(type):
		return _unit_cache[type]
	var def: Dictionary = UnitDefs.UNITS.get(type, {})
	var move: String = def.get("move", "")
	var foot := move == "foot"
	var air := move == "air"
	var v := {
		"drawer": DRAWER_INFANTRY if foot else DRAWER_VEHICLE,
		"flying": air,
		"barrel": 8,
		"box": { "w": 16, "h": 14, "top": 12 } if foot else BOX_SMALL,
		"trailDust": not foot and not air,
		"damageSmoke": not foot,
		"cargoGauge": false,
		"thrusters": false,
		"burrowDust": false,
		"miningDust": false,
	}
	v.merge(OVERRIDES.get(type, {}), true)
	_unit_cache[type] = v
	return v


## Felder: barrel, glow ("" = keiner), chimney (`SpriteBank.SmokeTone`), smokeOnlyWhileProducing.
static func structure_visual(type: String) -> Dictionary:
	if _structure_cache.has(type):
		return _structure_cache[type]
	var v := STRUCTURE_DEFAULT.duplicate()
	v.merge(STRUCTURE_OVERRIDES.get(type, {}), true)
	_structure_cache[type] = v
	return v
