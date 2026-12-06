# Datentabelle, ursprünglich aus der (gelöschten) JS-Version exportiert; wird jetzt hier gepflegt.
# Ganzzahlen sind int, alles andere float. Zum Verändern .duplicate(true) benutzen (const = schreibgeschützt).
extends RefCounted

const SKILLS = {
	"wuchtschlag": {
		"name": "Wuchtschlag",
		"icon": "smash",
		"cls": "brecher",
		"level": 1,
		"cd": 4,
		"target": "enemy",
		"range": 1,
		"needs": "melee",
		"desc": "160 % Waffenschaden. Wenn du schon klopfst, dann richtig."
	},
	"tuerschlag": {
		"name": "Türschlag",
		"icon": "bash",
		"cls": "brecher",
		"level": 2,
		"cd": 6,
		"target": "enemy",
		"range": 1,
		"needs": "melee",
		"desc": "80 % Schaden, betäubt 2 Züge und stößt 1 Feld zurück."
	},
	"adrenalinschub": {
		"name": "Adrenalinschub",
		"icon": "adren",
		"cls": "brecher",
		"level": 3,
		"cd": 10,
		"target": "self",
		"needs": null,
		"desc": "Heilt 15 % und gibt 4 Züge lang +40 % Rüstung."
	},
	"wirbelhieb": {
		"name": "Wirbelhieb",
		"icon": "whirl",
		"cls": "brecher",
		"level": 5,
		"cd": 6,
		"target": "self",
		"needs": "melee",
		"desc": "Trifft alle angrenzenden Gegner mit 100 % Schaden."
	},
	"ansturm": {
		"name": "Ansturm",
		"icon": "charge",
		"cls": "brecher",
		"level": 7,
		"cd": 8,
		"target": "line",
		"range": 4,
		"needs": "melee",
		"desc": "Stürme bis zu 4 Felder und triff den ersten Gegner: 130 % + 1 Zug Betäubung."
	},
	"schrottlawine": {
		"name": "Schrottlawine",
		"icon": "avalanche",
		"cls": "brecher",
		"level": 10,
		"cd": 10,
		"target": "enemy",
		"range": 1,
		"needs": "melee",
		"desc": "260 % Waffenschaden. Sagt man das so? Ja."
	},
	"gezielter_schuss": {
		"name": "Gezielter Schuss",
		"icon": "aim",
		"cls": "spaeher",
		"level": 1,
		"cd": 3,
		"target": "enemy",
		"range": "weapon",
		"needs": "ranged",
		"desc": "+30 % Trefferchance, 150 % Schaden."
	},
	"rueckzug": {
		"name": "Rückzug",
		"icon": "retreat",
		"cls": "spaeher",
		"level": 2,
		"cd": 6,
		"target": "tile",
		"range": 3,
		"needs": null,
		"desc": "Springt bis zu 3 Felder weit auf ein freies Feld. Taktischer Rückzug, kein Weglaufen."
	},
	"betaeubungsmunition": {
		"name": "Betäubungsmunition",
		"icon": "stunshot",
		"cls": "spaeher",
		"level": 3,
		"cd": 6,
		"target": "enemy",
		"range": "weapon",
		"needs": "ranged",
		"desc": "90 % Schaden, verlangsamt 3 Züge."
	},
	"sperrfeuer": {
		"name": "Sperrfeuer",
		"icon": "barrage",
		"cls": "spaeher",
		"level": 5,
		"cd": 7,
		"target": "tile",
		"range": 6,
		"needs": "ranged",
		"aoe": 1,
		"desc": "Streut 3×3 Felder mit 80 % Schaden ein."
	},
	"brandmunition": {
		"name": "Brandmunition",
		"icon": "fireshot",
		"cls": "spaeher",
		"level": 7,
		"cd": 6,
		"target": "enemy",
		"range": "weapon",
		"needs": "ranged",
		"desc": "100 % Schaden und 4 Züge Brennen."
	},
	"praezisionsschuss": {
		"name": "Präzisionsschuss",
		"icon": "snipe",
		"cls": "spaeher",
		"level": 10,
		"cd": 12,
		"target": "enemy",
		"range": "weapon",
		"needs": "ranged",
		"desc": "Trifft immer und kritisch. 300 % Schaden."
	},
	"elektroschock": {
		"name": "Elektroschock",
		"icon": "zap",
		"cls": "hacker",
		"level": 1,
		"cd": 3,
		"target": "enemy",
		"range": 6,
		"needs": null,
		"desc": "Elektroschaden (INT), trifft immer. Maschinen nehmen +30 %."
	},
	"emp_puls": {
		"name": "EMP-Puls",
		"icon": "emp",
		"cls": "hacker",
		"level": 2,
		"cd": 8,
		"target": "self",
		"needs": null,
		"aoe": 2,
		"desc": "Puls um dich (Radius 2): 70 % Schaden, betäubt Maschinen 2 Züge."
	},
	"virus": {
		"name": "Virus",
		"icon": "virus",
		"cls": "hacker",
		"level": 3,
		"cd": 6,
		"target": "enemy",
		"range": 6,
		"needs": null,
		"desc": "5 Züge Virus: Gift-Schaden und −30 % Rüstung."
	},
	"schutzfeld": {
		"name": "Schutzfeld",
		"icon": "shield",
		"cls": "hacker",
		"level": 5,
		"cd": 10,
		"target": "self",
		"needs": null,
		"desc": "Absorbiert Schaden (20 + 3×INT) für 6 Züge."
	},
	"phasensprung": {
		"name": "Phasensprung",
		"icon": "blink",
		"cls": "hacker",
		"level": 7,
		"cd": 7,
		"target": "tile",
		"range": 5,
		"needs": null,
		"desc": "Teleportiert dich auf ein sichtbares freies Feld in 5 Reichweite."
	},
	"ueberlastung": {
		"name": "Überlastung",
		"icon": "overload",
		"cls": "hacker",
		"level": 10,
		"cd": 11,
		"target": "tile",
		"range": 6,
		"needs": null,
		"aoe": 2,
		"desc": "Radius 2: 220 % Elektroschaden, betäubt Maschinen 1 Zug."
	}
}
