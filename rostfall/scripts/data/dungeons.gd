# Datentabelle, ursprünglich aus der (gelöschten) JS-Version exportiert; wird jetzt hier gepflegt.
# Ganzzahlen sind int, alles andere float. Zum Verändern .duplicate(true) benutzen (const = schreibgeschützt).
extends RefCounted

const DUNGEONS = {
	"ruinen": {
		"name": "Die Ruinen",
		"floors": 3,
		"gen": "cave",
		"base": 1,
		"recommend": 1,
		"boss": "boss_abriss",
		"w": 64,
		"h": 46,
		"ambient": "ruinen",
		"floorNames": ["Überwucherte Straßen", "Eingestürzte Wohnblöcke", "Abrissgebiet"]
	},
	"fabrik": {
		"name": "Fabrik 7",
		"floors": 3,
		"gen": "rooms",
		"base": 5,
		"recommend": 5,
		"boss": "boss_werk",
		"w": 64,
		"h": 46,
		"ambient": "fabrik",
		"floorNames": ["Lagerhallen", "Fließbandebene", "Chefetage"]
	},
	"kern": {
		"name": "Der Kern",
		"floors": 2,
		"gen": "rooms",
		"base": 8,
		"recommend": 8,
		"boss": "boss_mama",
		"w": 60,
		"h": 44,
		"ambient": "kern",
		"floorNames": ["Rechenzentrum", "Mamas Wohnzimmer"]
	}
}
