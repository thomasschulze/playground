class_name AiProfile
extends RefCounted
## KI-Feinabstimmung je Schwierigkeitsgrad, skaliert mit der Aggression der Mission (0..1). Zeiten in Sekunden.

const BASE := {
	"easy": { "firstWave": 480.0, "waveInterval": 280.0, "waveSize": 3, "waveGrowth": 1, "maxWave": 8, "reserve": 450, "harvestersPerRefinery": 1.0, "maxHarvesters": 3, "turrets": 2, "maxArmy": 16, "income": 0.8 },
	"normal": { "firstWave": 360.0, "waveInterval": 200.0, "waveSize": 4, "waveGrowth": 2, "maxWave": 12, "reserve": 300, "harvestersPerRefinery": 1.5, "maxHarvesters": 4, "turrets": 3, "maxArmy": 24, "income": 1.0 },
	"hard": { "firstWave": 210.0, "waveInterval": 140.0, "waveSize": 6, "waveGrowth": 3, "maxWave": 20, "reserve": 150, "harvestersPerRefinery": 2.0, "maxHarvesters": 5, "turrets": 4, "maxArmy": 34, "income": 1.3 },
}

## Gewünschte Strukturanzahl in Baureihenfolge: `[typ, anzahl]`
const STRUCTURE_ORDER := [
	["power", 1], ["refinery", 1], ["barracks", 1], ["power", 2], ["factory", 1], ["turret", 1],
	["radar", 1], ["refinery", 2], ["power", 3], ["turret", 2], ["techcenter", 1], ["power", 4],
	["rturret", 1], ["hangar", 1], ["repairpad", 1], ["turret", 3], ["power", 5], ["rturret", 2],
	["turret", 4], ["power", 6], ["wall", 4], ["wall", 8],
]

## Gewichtete Einheitenmischung (Reihenfolge wie im Original).
const UNIT_WEIGHTS := {
	"infantry": 3.0, "rocketeer": 2.2, "scout": 1.0, "tank": 4.0, "artillery": 1.4, "heavytank": 2.6, "gunship": 1.4,
}


## Profil für Schwierigkeit und Aggression (0..1).
static func make(difficulty: String, aggression: float = 0.5) -> Dictionary:
	var b: Dictionary = BASE.get(difficulty, BASE["normal"])
	var a := maxf(0.0, minf(1.0, aggression))
	var p := b.duplicate()
	p["firstWave"] = float(b["firstWave"]) * maxf(0.75, 1.5 - a)
	p["waveInterval"] = float(b["waveInterval"]) * (1.4 - 0.6 * a)
	p["waveSize"] = maxi(2, Bits.js_round_i(float(b["waveSize"]) * (0.7 + 0.6 * a)))
	p["maxArmy"] = Bits.js_round_i(float(b["maxArmy"]) * (0.4 + 0.8 * a))
	return p
