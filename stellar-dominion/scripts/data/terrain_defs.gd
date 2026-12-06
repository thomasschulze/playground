# GENERIERT von tools/golden/gen_data.mjs aus stellar-dominion-js/src/data/terrain.js – nicht von Hand ändern.
# Schlüssel und Werte sind identisch zum JS-Original.
class_name TerrainDefs
extends RefCounted

# Terrain-Ids (eine pro Kartenfeld)
const GROUND := 0
const ROUGH := 1
const ROCK := 2
const MOUNTAIN := 3
const LIQUID := 4
const FOREST := 5

# Bewegungsklassen
const FOOT := "foot"
const WHEEL := "wheel"
const TRACK := "track"
const AIR := "air"

const RESOURCE_MAX := 1000

const TERRAIN_INFO := [
	{
		"id": 0,
		"key": "ground",
		"buildable": true,
		"resource": true,
		"beast": true,
		"speed": { "foot": 1.0, "wheel": 1.0, "track": 1.0 },
	},
	{
		"id": 1,
		"key": "rough",
		"buildable": false,
		"resource": true,
		"beast": true,
		"speed": { "foot": 0.85, "wheel": 0.6, "track": 0.75 },
	},
	{
		"id": 2,
		"key": "rock",
		"buildable": true,
		"resource": false,
		"beast": false,
		"speed": { "foot": 1.0, "wheel": 1.1, "track": 1.0 },
	},
	{
		"id": 3,
		"key": "mountain",
		"buildable": false,
		"resource": false,
		"beast": false,
		"speed": { "foot": 0.45, "wheel": 0.0, "track": 0.0 },
	},
	{
		"id": 4,
		"key": "liquid",
		"buildable": false,
		"resource": false,
		"beast": false,
		"speed": { "foot": 0.0, "wheel": 0.0, "track": 0.0 },
	},
	{
		"id": 5,
		"key": "forest",
		"buildable": false,
		"resource": false,
		"beast": false,
		"speed": { "foot": 0.7, "wheel": 0.0, "track": 0.0 },
	},
]
