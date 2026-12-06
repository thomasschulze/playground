class_name ChronosStory
extends RefCounted
## Texts for title, intro and ending screens and the verb line under the cursor.


static func texts() -> Dictionary:
	return {
		"title": "CHRONOS-7",
		"subtitle": "Eine Zeitreise in Pixeln",
		"start": "Neues Experiment",
		"continue": "Experiment fortsetzen",
		"controls": "Linksklick: benutzen · Rechtsklick / lange tippen: ansehen · Maus an den oberen Rand oder I: Inventar · H: Hotspots · F11: Vollbild",
		"ending_title": "Heimkehr geglückt",
		"ending": "Das Labor. Der Kaffee auf dem Werktisch dampft – frisch gebrüht.",
		"restart": "Neues Spiel",
		"stat_labels": {"jumps": "Sprünge", "clicks": "Klicks", "seconds": "Zeit"},
		## Asset attribution on the ending screen (full list: CREDITS.md).
		"credits": "Grafik (bearbeitet): \"Pixel Jungle\" – knik1985 (CC-BY 3.0) · Gothicvania & Co. – Luis Zuno/ansimuz (CC0, \"Warped Caves\" CC-BY 3.0) · \"Retro-futuristic Spaceship Backdrops\" – technopeasant (CC0)\nGodot · Dialogic · Pixelorama · Laigter · LMMS",
		## Verb line while an item is carried: item name, target name / item name alone.
		"use_with": "Benutze %s mit %s",
		"use_with_pending": "Benutze %s mit …",
	}
