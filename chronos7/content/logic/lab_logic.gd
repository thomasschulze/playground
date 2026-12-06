class_name LabLogic
extends RefCounted
## Labor 2026 – tutorial: find the spare fuse, power the machine, climb in.

const POWER := "lab.power"
const TOOLBOX := "lab.werkzeugkiste"



static func scenes() -> Array[SceneDef]:
	return [SceneDef.new("lab", "Labor", [
		{"id": "fenster", "name": "Fenster",
			"look": "Draußen schläft die Stadt. Nur ein Funkmast blinkt rot – hier ist die Zeit noch ganz gewöhnlich."},
		{"id": "whiteboard", "name": "Whiteboard",
			"look": "Eine Skizze: drei Punkte kreisen um einen Kern, daneben ein durchgestrichenes „Großvater-Paradoxon?“. Darüber, doppelt unterstrichen: 1 Sprung = 1 Resonator. Darunter: 3 Resonatoren = Heimweg."},
		{"id": "uhr", "name": "Wanduhr",
			"look": "Die Wanduhr über dem Regal zeigt 23:47. Sie tickt ein bisschen zu laut – oder bilde ich mir das nur ein?"},
		{"id": "regal", "name": "Wandregal",
			"look": "Auf dem Lochblechregal: „Zeit für Anfänger“, „Paradoxa vermeiden in 10 Schritten“ und ein Glas mit grün leuchtendem Irgendwas."},
		{"id": "monitor", "name": "Monitor",
			"look": "Im Messschrank steckt ein Monitor mit einer Simulation: drei Lichtpunkte umkreisen einen Kern. Darunter blinkt „RES 0/3“.",
			"use": "Passwortgeschützt. Das Passwort-Hinweisfeld sagt: „Mein Lieblingsparadoxon“. Ich lasse es lieber."},
		{"id": "notiz", "name": "Notiz der Professorin",
			"look": "Ein Zettel, an den Messschrank geklebt: „Liebe Assistenz! CHRONOS-7 ist bereit für den Probelauf. Der Kern speichert nur Energie für EINEN Sprung. Danach braucht er einen Resonator aus der jeweiligen Epoche. Drei Resonatoren, und der Heimweg steht offen. PS: Die Sicherung im Hochspannungsschrank ist mal wieder durch. – Prof. A. Zeitler“"},
		{"id": "kaffee", "name": "Kaffeetasse",
			"look": "Eine Tasse auf der Bodenplatte des Feldgenerators. Eiskalt. Die Professorin war wohl in Eile.",
			"use": "Kalter Kaffee macht nicht schön. Und schon gar nicht zeitreisetauglich."},
		{"id": "werkzeugkiste", "name": "Werkzeugschrank",
			"look": "Der Werkzeugschrank der Professorin. Ordnung ist etwas für Leute ohne Zeitmaschine.",
			"use": HotspotKit.one_shot("sicherung", TOOLBOX,
				"Die Schranktür klemmt, dann gibt sie nach. Zwischen Schrauben und Kabelbindern liegt eine Ersatzsicherung.",
				"Nur noch Schrauben, Kabelbinder und ein angebissener Keks.")},
		{"id": "sicherungskasten", "name": "Hochspannungsschrank",
			"look": HotspotKit.by_flag(POWER,
				"Alle Sicherungen sitzen. Die Kontrollleuchten strahlen grün, die Anzeigen zeigen Spannung.",
				"DANGER – HIGH VOLTAGE. Die Warnlampe blinkt rot, die mittlere Sicherung ist schwarz verschmort und sprüht Funken. Kein Wunder, dass hier nichts geht."),
			"use": HotspotKit.by_flag(POWER, "Läuft. Nicht anfassen.", "Ohne Ersatz kann ich die kaputte Sicherung nicht tauschen."),
			"use_with": {"sicherung": _insert_fuse}},
		HotspotKit.machine_entrance(
			HotspotKit.by_flag(POWER,
				"Der Feldgenerator von CHRONOS-7 glüht: Der Parabolschirm leuchtet cyan, zwischen Schirm und Emitter flimmert das Einstiegsfeld – und alles summt beunruhigend zufrieden.",
				"Der Feldgenerator von CHRONOS-7: ein Druckzylinder mit Parabolschirm, daneben der Emitter auf seinem Stativ. Ohne Strom nur ein sehr teurer Haufen Edelstahl."),
			"CHRONOS-7", "Du trittst zwischen Schirm und Emitter. Ein Kribbeln im Nacken – und du sitzt im Cockpit."),
	])]


static func _insert_fuse(ctx: ActionContext) -> void:
	HotspotKit.consume("sicherung", POWER,
		"Klack! Die Warnlampe erlischt, die Kontrollleuchten springen auf Grün, und der Parabolschirm von CHRONOS-7 glüht cyan auf. Der Kern ist für genau einen Sprung geladen.").call(ctx)
	ctx.control.add_charge(1)
