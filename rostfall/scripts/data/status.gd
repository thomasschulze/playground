# Datentabelle, ursprünglich aus der (gelöschten) JS-Version exportiert; wird jetzt hier gepflegt.
# Ganzzahlen sind int, alles andere float. Zum Verändern .duplicate(true) benutzen (const = schreibgeschützt).
extends RefCounted

const STATUS = {
	"blutung": {
		"name": "Blutung",
		"icon": "bleed",
		"color": "#d03a3a",
		"harmful": true,
		"desc": "Verliert jede Runde LP. Pflaster stoppt es."
	},
	"gift": {"name": "Gift", "icon": "poison", "color": "#7fd16a", "harmful": true, "desc": "Verliert jede Runde LP."},
	"virus": {"name": "Virus", "icon": "virus", "color": "#6bf0b0", "harmful": true, "desc": "Giftschaden, −30 % Rüstung."},
	"brennen": {"name": "Brennen", "icon": "fire", "color": "#ff8a2e", "harmful": true, "desc": "Verliert jede Runde LP."},
	"betaeubt": {
		"name": "Betäubt",
		"icon": "stun",
		"color": "#ffe36b",
		"harmful": true,
		"desc": "Überspringt die nächsten Züge."
	},
	"verlangsamt": {
		"name": "Verlangsamt",
		"icon": "slow",
		"color": "#6fb3ff",
		"harmful": true,
		"desc": "Handelt deutlich seltener."
	},
	"hast": {"name": "Beschleunigt", "icon": "haste", "color": "#ffd24a", "harmful": false, "desc": "Handelt öfter."},
	"panzer": {"name": "Gehärtet", "icon": "armor", "color": "#b8c6d6", "harmful": false, "desc": "+40 % Rüstung."},
	"schild": {"name": "Schutzfeld", "icon": "shield", "color": "#4fd8ff", "harmful": false, "desc": "Absorbiert Schaden."},
	"aufmerksam": {
		"name": "Angeschlagen",
		"icon": "weak",
		"color": "#e0a0ff",
		"harmful": true,
		"desc": "Erleidet mehr Schaden."
	}
}
