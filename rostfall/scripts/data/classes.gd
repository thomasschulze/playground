# Datentabelle, ursprünglich aus der (gelöschten) JS-Version exportiert; wird jetzt hier gepflegt.
# Ganzzahlen sind int, alles andere float. Zum Verändern .duplicate(true) benutzen (const = schreibgeschützt).
extends RefCounted

const CLASSES = {
	"brecher": {
		"name": "Brecher",
		"title": "Nahkämpfer",
		"color": "#d98a3d",
		"blurb": "Früher Möbelpacker, heute Schrottpresse auf zwei Beinen. Hält viel aus, schlägt härter, redet wenig.",
		"stats": {"str": 8, "agi": 4, "int": 2, "vit": 8},
		"perLevel": {"str": 1, "agi": 0.5, "int": 0, "vit": 1},
		"weapon": "brechstange",
		"offhand": "tuerschild",
		"body": "lederjacke",
		"head": null,
		"feet": "arbeitsstiefel",
		"skills": ["wuchtschlag", "tuerschlag", "adrenalinschub", "wirbelhieb", "ansturm", "schrottlawine"],
		"look": {"skin": "#c08a68", "hair": "#2a1d17", "cloth": "#7a4a2c", "trim": "#c9a55a", "style": "short"}
	},
	"spaeher": {
		"name": "Späher",
		"title": "Fernkämpfer",
		"color": "#7fb04a",
		"blurb": "Hat den ersten Roboteraufstand aus einem Hochsitz beobachtet. Trifft was er sieht – und sieht fast alles.",
		"stats": {"str": 4, "agi": 9, "int": 3, "vit": 6},
		"perLevel": {"str": 0.5, "agi": 1.5, "int": 0, "vit": 0.5},
		"weapon": "revolver",
		"offhand": null,
		"body": "lederjacke",
		"head": "kappe",
		"feet": "turnschuhe",
		"skills": ["gezielter_schuss", "rueckzug", "betaeubungsmunition", "sperrfeuer", "brandmunition", "praezisionsschuss"],
		"look": {"skin": "#d2a07a", "hair": "#6b4a2a", "cloth": "#4e6a3a", "trim": "#b79a5a", "style": "cap"}
	},
	"hacker": {
		"name": "Hacker",
		"title": "Techno-Magier",
		"color": "#3fd0e0",
		"blurb": "Redet mit Maschinen – und hat gelernt, ihnen Dinge zu sagen, die sie nicht hören wollen.",
		"stats": {"str": 2, "agi": 5, "int": 10, "vit": 5},
		"perLevel": {"str": 0, "agi": 0.5, "int": 1.8, "vit": 0.7},
		"weapon": "handterminal",
		"offhand": "kondensator",
		"body": "lederjacke",
		"head": null,
		"feet": "turnschuhe",
		"skills": ["elektroschock", "emp_puls", "virus", "schutzfeld", "phasensprung", "ueberlastung"],
		"look": {"skin": "#e0b896", "hair": "#20243a", "cloth": "#25506e", "trim": "#3fd0e0", "style": "hood"}
	}
}

const MAX_LEVEL = 20

const STAT_HINTS = {
	"str": "+0,6 Schaden im Nahkampf, +1 LP je Punkt.",
	"agi": "+Trefferchance, +Ausweichen, +Krit, +0,6 Schaden bei Fernkampf.",
	"int": "+0,8 Schaden bei Hack-Geräten und Hack-Fertigkeiten, stärkere Schilde.",
	"vit": "+6 Lebenspunkte und etwas Rüstung je Punkt."
}

const STAT_NAMES = {"str": "Stärke", "agi": "Geschick", "int": "Intellekt", "vit": "Zähigkeit"}

# xpForLevel(): Funktion, von Hand in scripts/core übertragen.
