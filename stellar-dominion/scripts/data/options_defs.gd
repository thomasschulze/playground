# GENERIERT von tools/golden/gen_data.mjs aus stellar-dominion-js/src/data/options.js – nicht von Hand ändern.
# Schlüssel und Werte sind identisch zum JS-Original.
class_name OptionDefs
extends RefCounted

const GAME_SPEEDS := [0.5, 0.75, 1.0, 1.5, 2.0]

const DIFFICULTIES := [
	{ "key": "easy", "label": "Leicht" },
	{ "key": "normal", "label": "Normal" },
	{ "key": "hard", "label": "Schwer" },
]

## Anzeigename pro Spieltempo.
const SPEED_LABELS := {
	"1": "Normal",
	"2": "Sehr schnell",
	"0.5": "Sehr langsam",
	"0.75": "Langsam",
	"1.5": "Schnell",
}
