# Datentabelle, ursprünglich aus der (gelöschten) JS-Version exportiert; wird jetzt hier gepflegt.
# Ganzzahlen sind int, alles andere float. Zum Verändern .duplicate(true) benutzen (const = schreibgeschützt).
extends RefCounted

const AFFIXES = [
	{"prefix": "Stahl", "mods": {"armor": 2}, "slots": ["head", "body", "feet", "offhand"]},
	{"prefix": "Titan", "mods": {"armor": 4}, "slots": ["head", "body", "feet", "offhand"], "min": 2},
	{"prefix": "Hydraulik", "mods": {"str": 2}, "slots": ["weapon", "body", "ring", "amulet", "head"]},
	{"prefix": "Servo", "mods": {"agi": 2}, "slots": ["weapon", "feet", "ring", "amulet", "body"]},
	{"prefix": "Neuro", "mods": {"int": 2}, "slots": ["weapon", "head", "ring", "amulet", "offhand"]},
	{"prefix": "Zäh", "mods": {"vit": 2}, "slots": ["body", "feet", "head", "ring", "amulet"]},
	{"prefix": "Präzisions", "mods": {"acc": 5}, "slots": ["weapon", "head", "ring"]},
	{"prefix": "Schatten", "mods": {"dodge": 4}, "slots": ["body", "feet", "ring", "amulet", "head"]},
	{"prefix": "Hochspannungs", "mods": {"dmg": 2}, "slots": ["weapon"]},
	{"prefix": "Killer", "mods": {"crit": 6}, "slots": ["weapon", "ring", "amulet"]},
	{"prefix": "Reparatur", "mods": {"hp": 12}, "slots": ["body", "head", "amulet", "ring", "feet"]},
	{"prefix": "Reaktor", "mods": {"dmg": 3, "crit": 3}, "slots": ["weapon"], "min": 3}
]

const BASES = {
	"brechstange": {
		"name": "Brechstange",
		"slot": "weapon",
		"cat": "melee",
		"icon": "crowbar",
		"dmg": [4, 7],
		"acc": 2,
		"range": 1,
		"value": 20,
		"tier": 1,
		"desc": "Löst Probleme. Und Schrauben. Und gelegentlich Schädel."
	},
	"kampfmesser": {
		"name": "Kampfmesser",
		"slot": "weapon",
		"cat": "melee",
		"icon": "knife",
		"dmg": [3, 5],
		"acc": 8,
		"crit": 6,
		"range": 1,
		"value": 24,
		"tier": 1,
		"desc": "Klein, scharf, diskussionsfrei."
	},
	"machete": {
		"name": "Machete",
		"slot": "weapon",
		"cat": "melee",
		"icon": "machete",
		"dmg": [5, 8],
		"acc": 0,
		"crit": 3,
		"range": 1,
		"value": 45,
		"tier": 2,
		"desc": "Gartenarbeit und Maschinenabbau in einem Werkzeug."
	},
	"feueraxt": {
		"name": "Feuerwehraxt",
		"slot": "weapon",
		"cat": "melee",
		"icon": "axe",
		"dmg": [6, 11],
		"acc": -4,
		"range": 1,
		"value": 70,
		"tier": 3,
		"desc": "Gedacht für Türen. Funktioniert auch bei Türsteher-Bots."
	},
	"rohrlanze": {
		"name": "Rohrlanze",
		"slot": "weapon",
		"cat": "melee",
		"icon": "spear",
		"dmg": [5, 9],
		"acc": 2,
		"range": 2,
		"value": 65,
		"tier": 3,
		"desc": "Reichweite 2. Perfekt, um Abstand zu halten – auch emotional."
	},
	"stromklinge": {
		"name": "Stromklinge",
		"slot": "weapon",
		"cat": "melee",
		"icon": "shockblade",
		"dmg": [8, 14],
		"acc": 3,
		"range": 1,
		"value": 160,
		"tier": 4,
		"element": "elektro",
		"desc": "Schneidet. Zuckt. Gibt Robotern das Gefühl, endlich etwas zu spüren."
	},
	"revolver": {
		"name": "Revolver",
		"slot": "weapon",
		"cat": "ranged",
		"icon": "pistol",
		"dmg": [4, 8],
		"acc": 4,
		"range": 6,
		"value": 40,
		"tier": 1,
		"desc": "Sechs Schuss, null Garantie."
	},
	"armbrust": {
		"name": "Armbrust",
		"slot": "weapon",
		"cat": "ranged",
		"icon": "crossbow",
		"dmg": [6, 10],
		"acc": 0,
		"range": 7,
		"value": 60,
		"tier": 2,
		"desc": "Leise, analog, hackfrei."
	},
	"jagdgewehr": {
		"name": "Jagdgewehr",
		"slot": "weapon",
		"cat": "ranged",
		"icon": "rifle",
		"dmg": [8, 13],
		"acc": 2,
		"range": 8,
		"value": 110,
		"tier": 3,
		"desc": "Opa nutzte es für Wild. Du nutzt es für Wildgewordene."
	},
	"railgun": {
		"name": "Schienenkarabiner",
		"slot": "weapon",
		"cat": "ranged",
		"icon": "railgun",
		"dmg": [11, 18],
		"acc": 4,
		"range": 8,
		"value": 220,
		"tier": 4,
		"element": "elektro",
		"desc": "Beschleunigt Schrott auf ungefähr „autsch\"."
	},
	"handterminal": {
		"name": "Handterminal",
		"slot": "weapon",
		"cat": "focus",
		"icon": "terminal",
		"dmg": [3, 6],
		"acc": 6,
		"range": 5,
		"value": 45,
		"tier": 1,
		"element": "elektro",
		"desc": "Läuft auf Windows 95. Das erklärt vieles."
	},
	"datenhandschuh": {
		"name": "Datenhandschuh",
		"slot": "weapon",
		"cat": "focus",
		"icon": "glove",
		"dmg": [5, 9],
		"acc": 6,
		"range": 5,
		"value": 90,
		"tier": 3,
		"element": "elektro",
		"desc": "Man klatscht in die Hände – Maschinen zucken."
	},
	"quantenstab": {
		"name": "Quantenstab",
		"slot": "weapon",
		"cat": "focus",
		"icon": "staff",
		"dmg": [8, 14],
		"acc": 8,
		"range": 6,
		"value": 190,
		"tier": 4,
		"element": "elektro",
		"desc": "Befindet sich gleichzeitig in Gebrauch und kaputt."
	},
	"tuerschild": {
		"name": "Autotür-Schild",
		"slot": "offhand",
		"cat": "shield",
		"icon": "shield",
		"armor": 5,
		"dodge": -2,
		"value": 35,
		"tier": 1,
		"desc": "Zuvor: Beifahrertür. Jetzt: Lebensversicherung."
	},
	"verkehrsschild": {
		"name": "Stoppschild",
		"slot": "offhand",
		"cat": "shield",
		"icon": "stopsign",
		"armor": 8,
		"dodge": -3,
		"value": 60,
		"tier": 2,
		"desc": "Roboter ignorieren es. Pfeile nicht."
	},
	"riotshield": {
		"name": "Polizeischild",
		"slot": "offhand",
		"cat": "shield",
		"icon": "riot",
		"armor": 12,
		"dodge": -4,
		"value": 120,
		"tier": 3,
		"desc": "Sagt „POLIZEI\" und meint „nicht jetzt\"."
	},
	"kondensator": {
		"name": "Kondensator",
		"slot": "offhand",
		"cat": "trinket",
		"icon": "capacitor",
		"mods": {"int": 3},
		"value": 55,
		"tier": 2,
		"desc": "Speichert Energie. Und Grollen."
	},
	"kappe": {
		"name": "Baseballkappe",
		"slot": "head",
		"cat": "armor",
		"icon": "cap",
		"armor": 1,
		"value": 12,
		"tier": 1,
		"desc": "Schützt vor Sonne. Und vor nichts sonst."
	},
	"bauhelm": {
		"name": "Bauhelm",
		"slot": "head",
		"cat": "armor",
		"icon": "hardhat",
		"armor": 3,
		"value": 30,
		"tier": 1,
		"desc": "Sicherheit geht vor. Leider nicht in dieser Epoche."
	},
	"motorradhelm": {
		"name": "Motorradhelm",
		"slot": "head",
		"cat": "armor",
		"icon": "moto",
		"armor": 5,
		"value": 55,
		"tier": 2,
		"desc": "Visier unten, Würde oben."
	},
	"kampfhelm": {
		"name": "Kampfhelm",
		"slot": "head",
		"cat": "armor",
		"icon": "combathelm",
		"armor": 8,
		"value": 120,
		"tier": 3,
		"desc": "Militärstandard. Vom richtigen Militär."
	},
	"nachtsicht": {
		"name": "Nachtsichtbrille",
		"slot": "head",
		"cat": "armor",
		"icon": "goggles",
		"armor": 3,
		"acc": 5,
		"value": 100,
		"tier": 3,
		"desc": "Alles grün. Auch die Aussichten."
	},
	"lederjacke": {
		"name": "Lederjacke",
		"slot": "body",
		"cat": "armor",
		"icon": "jacket",
		"armor": 4,
		"value": 28,
		"tier": 1,
		"desc": "Stil überlebt jede Apokalypse."
	},
	"schutzweste": {
		"name": "Schutzweste",
		"slot": "body",
		"cat": "armor",
		"icon": "vest",
		"armor": 8,
		"value": 60,
		"tier": 2,
		"desc": "Von „Wach & Schließ\" – die haben nicht geschlossen."
	},
	"kevlarmantel": {
		"name": "Kevlarmantel",
		"slot": "body",
		"cat": "armor",
		"icon": "coat",
		"armor": 13,
		"dodge": -2,
		"value": 130,
		"tier": 3,
		"desc": "Schwer, warm, kugelabweisend."
	},
	"exoweste": {
		"name": "Exo-Weste",
		"slot": "body",
		"cat": "armor",
		"icon": "exo",
		"armor": 18,
		"value": 240,
		"tier": 4,
		"desc": "Prototyp. Piept bei jeder Bewegung „Gut gemacht!\"."
	},
	"turnschuhe": {
		"name": "Turnschuhe",
		"slot": "feet",
		"cat": "armor",
		"icon": "sneakers",
		"armor": 1,
		"dodge": 3,
		"value": 18,
		"tier": 1,
		"desc": "Gedämpft. Wie deine Erwartungen."
	},
	"arbeitsstiefel": {
		"name": "Arbeitsstiefel",
		"slot": "feet",
		"cat": "armor",
		"icon": "boots",
		"armor": 3,
		"value": 32,
		"tier": 1,
		"desc": "Stahlkappe, Schweißgeruch inklusive."
	},
	"kampfstiefel": {
		"name": "Kampfstiefel",
		"slot": "feet",
		"cat": "armor",
		"icon": "combatboots",
		"armor": 6,
		"value": 80,
		"tier": 3,
		"desc": "Hinterlassen Eindruck. Und Abdruck."
	},
	"drahtring": {
		"name": "Drahtring",
		"slot": "ring",
		"cat": "trinket",
		"icon": "ring",
		"mods": {},
		"value": 20,
		"tier": 1,
		"desc": "Aus Kupferkabel gebogen. Romantisch, ganz ehrlich."
	},
	"chipring": {
		"name": "Chipring",
		"slot": "ring",
		"cat": "trinket",
		"icon": "chipring",
		"mods": {},
		"value": 50,
		"tier": 2,
		"desc": "Enthält 4 KB Liebeskummer."
	},
	"marke": {
		"name": "Erkennungsmarke",
		"slot": "amulet",
		"cat": "trinket",
		"icon": "dogtag",
		"mods": {},
		"value": 30,
		"tier": 1,
		"desc": "Gehörte jemandem. Der hat sie nicht mehr gebraucht."
	},
	"datenkristall": {
		"name": "Datenkristall",
		"slot": "amulet",
		"cat": "trinket",
		"icon": "crystal",
		"mods": {},
		"value": 70,
		"tier": 3,
		"desc": "Enthält die komplette Wikipedia. Auf Chinesisch."
	},
	"nanogel": {
		"name": "Nanogel",
		"slot": null,
		"cat": "consumable",
		"icon": "gel",
		"use": {"heal": 0.45},
		"value": 40,
		"tier": 1,
		"stack": 10,
		"desc": "Heilt 45 % der Lebenspunkte. Schmeckt nach Zukunft und Zitrone."
	},
	"pflaster": {
		"name": "Pflaster",
		"slot": null,
		"cat": "consumable",
		"icon": "bandage",
		"use": {"heal": 0.2, "cure": ["blutung"]},
		"value": 15,
		"tier": 1,
		"stack": 10,
		"desc": "Heilt 20 %, stoppt Blutungen. Mit Dinosaurier-Motiv."
	},
	"konserve": {
		"name": "Konserve",
		"slot": null,
		"cat": "consumable",
		"icon": "can",
		"use": {"heal": 0.25},
		"value": 12,
		"tier": 1,
		"stack": 10,
		"desc": "Ohne Etikett. Überraschungsmenü: heute vermutlich Bohnen."
	},
	"antivirus": {
		"name": "Antivirus-Spritze",
		"slot": null,
		"cat": "consumable",
		"icon": "syringe",
		"use": {"cure": ["virus", "gift", "brennen", "blutung"]},
		"value": 25,
		"tier": 1,
		"stack": 10,
		"desc": "Entfernt Virus, Gift, Feuer und Blutung. Kein Abo nötig."
	},
	"adrenalin": {
		"name": "Adrenalinspritze",
		"slot": null,
		"cat": "consumable",
		"icon": "adrenaline",
		"use": {"status": ["hast", 6, 1]},
		"value": 45,
		"tier": 2,
		"stack": 5,
		"desc": "Du bist 6 Züge lang schneller. Der Puls ist anderer Meinung."
	},
	"emp_granate": {
		"name": "EMP-Granate",
		"slot": null,
		"cat": "consumable",
		"icon": "emp",
		"use": {"throw": {"r": 2, "dmg": [10, 16], "element": "elektro", "stun": 2}},
		"value": 40,
		"tier": 2,
		"stack": 5,
		"desc": "Wurf, Radius 2. Betäubt Maschinen. Menschen finden sie nur laut."
	},
	"brandsatz": {
		"name": "Brandsatz",
		"slot": null,
		"cat": "consumable",
		"icon": "molotov",
		"use": {"throw": {"r": 1, "dmg": [8, 13], "element": "feuer", "burn": 4}},
		"value": 30,
		"tier": 1,
		"stack": 5,
		"desc": "Flasche, Lappen, Feuerzeug. Das Rezept deiner Oma."
	},
	"schrott": {
		"name": "Altmetall",
		"slot": null,
		"cat": "junk",
		"icon": "scrap",
		"value": 6,
		"tier": 1,
		"stack": 20,
		"desc": "Wert: Schrauben. Viele davon, wenn man nett fragt."
	},
	"platine": {
		"name": "Platine",
		"slot": null,
		"cat": "junk",
		"icon": "board",
		"value": 14,
		"tier": 1,
		"stack": 20,
		"desc": "Grün, funkelnd, überraschend wertvoll."
	},
	"prozessor": {
		"name": "Prozessor",
		"slot": null,
		"cat": "quest",
		"icon": "cpu",
		"value": 30,
		"tier": 2,
		"stack": 20,
		"desc": "Denkt mehr nach als du. Das ist nicht schwer."
	},
	"schwarzbrot": {
		"name": "Altes Schwarzbrot",
		"slot": null,
		"cat": "quest",
		"icon": "bread",
		"value": 2,
		"tier": 1,
		"stack": 5,
		"desc": "Von vor dem Krieg. Der Schimmel hat inzwischen Rang und Namen."
	},
	"kernschluessel": {
		"name": "Admin-Schlüsselkarte",
		"slot": null,
		"cat": "quest",
		"icon": "keycard",
		"value": 0,
		"tier": 5,
		"stack": 1,
		"desc": "Zugriff Ebene 0. Passwort: „Passwort1\"."
	}
}

const RARITY = [
	{"id": 0, "name": "Gewöhnlich", "color": "#b8b2a6", "affixes": 0, "mult": 1},
	{"id": 1, "name": "Brauchbar", "color": "#7fd16a", "affixes": 1, "mult": 1.12},
	{"id": 2, "name": "Modifiziert", "color": "#52a8ff", "affixes": 2, "mult": 1.25},
	{"id": 3, "name": "Prototyp", "color": "#c277ff", "affixes": 3, "mult": 1.4},
	{"id": 4, "name": "Relikt", "color": "#ff9a2e", "affixes": 4, "mult": 1.6}
]

const RELIC_NAMES = {
	"melee": ["»Rostbeißer«", "»Gnadenlos«", "»Der Kundendienst«", "»Update-Verweigerer«"],
	"ranged": ["»Letzte Meinung«", "»Ping«", "»Fernwartung«", "»Zielgerade«"],
	"focus": ["»Root-Zugriff«", "»Admin-Rechte«", "»Strg+Alt+Entf«", "»Zero-Day«"],
	"armor": ["»Firewall«", "»Dickes Fell«", "»Nicht-Mein-Problem«", "»Backup«"],
	"shield": ["»Ablehnung«", "»Kein Zutritt«", "»Reklamation«"],
	"trinket": ["»Glückspixel«", "»Das Gute Kabel«", "»Erinnerung«"]
}

const SLOT_NAMES = {
	"weapon": "Waffe",
	"offhand": "Nebenhand",
	"head": "Kopf",
	"body": "Körper",
	"feet": "Füße",
	"ring": "Ring",
	"amulet": "Anhänger"
}
