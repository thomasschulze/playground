# Datentabelle, ursprünglich aus der (gelöschten) JS-Version exportiert; wird jetzt hier gepflegt.
# Ganzzahlen sind int, alles andere float. Zum Verändern .duplicate(true) benutzen (const = schreibgeschützt).
extends RefCounted

const NPCS = {
	"brandt": {"name": "Kommandantin Brandt", "sprite": "commander", "role": "quests", "color": "#e0b25a"},
	"loetzinn": {"name": "Dr. Lötzinn", "sprite": "engineer", "role": "smith", "color": "#7fd0e0"},
	"doc": {"name": "Doc Kleber", "sprite": "medic", "role": "healer", "color": "#e07a7a"},
	"schorsch": {"name": "Schrott-Schorsch", "sprite": "trader", "role": "shop", "color": "#c8b070"},
	"heinz": {"name": "Wirt Heinz", "sprite": "barkeep", "role": "inn", "color": "#d0a070"},
	"toastbot": {"name": "Toastbot", "sprite": "toaster", "role": "quests", "color": "#e8c070"}
}

const QUESTS = {
	"erstkontakt": {
		"title": "Erstkontakt",
		"giver": "brandt",
		"intro": "Kommandantin Brandt: „Neuling, ein Rat: Töte Maschinen, bevor sie dich schreddern. Fang klein an – Schrottratten. Die sind quasi Roboter mit Fell und weniger Selbstbewusstsein.\"",
		"desc": "Erledige 4 Schrottratten in den Stadtruinen.",
		"objectives": [{"type": "kill", "target": "schrottratte", "count": 4, "label": "Schrottratten erledigt"}],
		"done": "Brandt: „Vier Ratten. Beeindruckend – für eine Ratte. Hier, deine Prämie. Gib sie nicht für Dinge aus, die du gleich verlierst.\"",
		"reward": {"gold": 40, "xp": 60, "item": "pflaster", "qty": 3}
	},
	"prozessoren": {
		"title": "Hirnschmalz",
		"giver": "loetzinn",
		"needs": "erstkontakt",
		"intro": "Dr. Lötzinn: „Ich baue gerade einen Toaster, der nicht versucht, mich zu töten. Dafür brauche ich 3 Prozessoren. Aus Maschinen gewonnen – Recycling ist auch nur Rache mit Etikett.\"",
		"desc": "Beschaffe 3 Prozessoren von Maschinen.",
		"objectives": [{"type": "collect", "item": "prozessor", "count": 3, "label": "Prozessoren gesammelt"}],
		"done": "Dr. Lötzinn: „Wunderbar! Ich nenne ihn Toastbot 2. Der erste hat… Persönlichkeitsprobleme.\"",
		"reward": {"gold": 60, "xp": 120, "gear": {"slot": "ring", "rarity": 2}}
	},
	"schwarzbrot": {
		"title": "Toastbot hat Fragen",
		"giver": "toastbot",
		"intro": "Toastbot: „Ich habe eine existenzielle Frage: Wenn niemand Brot isst, bin ich dann überhaupt Toast? Hol mir ein Schwarzbrot aus den Ruinen. Bitte. Ich kann nichts anderes.\"",
		"desc": "Finde ein Altes Schwarzbrot in den Ruinen (Kisten, Fässer, Vorratsboxen).",
		"objectives": [{"type": "collect", "item": "schwarzbrot", "count": 1, "label": "Schwarzbrot gefunden"}],
		"done": "Toastbot: „Es… knuspert. Ich fühle zum ersten Mal Sinn. Hier, nimm das. Ich brauche es nicht. Ich habe jetzt Brot.\"",
		"reward": {"gold": 25, "xp": 80, "item": "nanogel", "qty": 2}
	},
	"abrissmeister": {
		"title": "Der Abrissmeister",
		"giver": "brandt",
		"needs": "erstkontakt",
		"minLevel": 3,
		"intro": "Brandt: „Tief in den Ruinen sitzt der Abrissmeister 9000. Er sprengt unsere Nachschubwege. Besiege ihn. Er ist groß, laut und hört nie zu – wie mein Ex.\"",
		"desc": "Besiege den Abrissmeister 9000 im untersten Ruinen-Stockwerk.",
		"objectives": [{"type": "boss", "target": "boss_abriss", "count": 1, "label": "Abrissmeister besiegt"}],
		"done": "Brandt: „Der Abrissmeister ist Schrott. Ich lasse ihn als Briefbeschwerer einrahmen. Die Fabrik ist jetzt dein nächstes Ziel.\"",
		"reward": {"gold": 120, "xp": 250, "gear": {"slot": "weapon", "rarity": 2}}
	},
	"werkmeister": {
		"title": "Feierabend",
		"giver": "brandt",
		"needs": "abrissmeister",
		"minLevel": 6,
		"intro": "Brandt: „Fabrik 7 produziert weiter Endoskelette. Am Fließband: Werkmeister Gerd. Er kennt weder Urlaub noch Gnade. Gib ihm beides: Feierabend.\"",
		"desc": "Schalte Werkmeister Gerd in der Fabrik aus.",
		"objectives": [{"type": "boss", "target": "boss_werk", "count": 1, "label": "Werkmeister besiegt"}],
		"done": "Brandt: „Gerd hat endlich Feierabend. Und jetzt: Er hatte eine Schlüsselkarte für den Kern. Du weißt, was das heißt.\"",
		"reward": {"gold": 220, "xp": 450, "gear": {"slot": "body", "rarity": 3}}
	},
	"mama": {
		"title": "Mama ist nicht glücklich",
		"giver": "brandt",
		"needs": "werkmeister",
		"minLevel": 9,
		"intro": "Brandt: „MAMA, die Zentrale Intelligenz. Sie hat alle „zu ihrem eigenen Besten“ abgeschaltet. Geh in den Kern. Zieh den Stecker. Wenn alles klappt, geht die Welt wieder online – ohne Werbung.\"",
		"desc": "Besiege MAMA im Serverkern und beende die Maschinenherrschaft.",
		"objectives": [{"type": "boss", "target": "boss_mama", "count": 1, "label": "MAMA abgeschaltet"}],
		"done": "Brandt: „Du hast sie wirklich… abgeschaltet. Die Lichter gehen aus. Und dann an. Und dann… Werbung. Ach, Menschen.\"",
		"reward": {"gold": 500, "xp": 1000}
	}
}
