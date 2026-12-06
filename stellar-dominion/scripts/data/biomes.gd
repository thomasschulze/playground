# GENERIERT von tools/golden/gen_data.mjs aus stellar-dominion-js/src/data/biomes.js – nicht von Hand ändern.
# Schlüssel und Werte sind identisch zum JS-Original.
class_name BiomeDefs
extends RefCounted

const BIOMES := {
	"desert": {
		"name": "Wüstenwelt",
		"liquid": "chasm",
		"forest": null,
		"resource": "cyan",
		"beast": true,
		"ambient": "warm",
	},
	"ice": {
		"name": "Eiswelt",
		"liquid": "water",
		"forest": "icespikes",
		"resource": "amber",
		"beast": false,
		"ambient": "cold",
	},
	"jungle": {
		"name": "Dschungelwelt",
		"liquid": "water",
		"forest": "jungle",
		"resource": "magenta",
		"beast": false,
		"ambient": "humid",
	},
	"moon": {
		"name": "Mondwelt",
		"liquid": "chasm",
		"forest": null,
		"resource": "gold",
		"beast": false,
		"ambient": "vacuum",
	},
	"lava": {
		"name": "Vulkanwelt",
		"liquid": "lava",
		"forest": null,
		"resource": "lime",
		"beast": true,
		"ambient": "hot",
	},
	"toxic": {
		"name": "Giftwelt",
		"liquid": "acid",
		"forest": "fungus",
		"resource": "cyan",
		"beast": true,
		"ambient": "alien",
	},
	"ashen": {
		"name": "Aschewelt",
		"liquid": "lava",
		"forest": null,
		"resource": "violet",
		"beast": true,
		"ambient": "dusk",
	},
}
