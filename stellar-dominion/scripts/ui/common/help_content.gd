class_name HelpContent
extends RefCounted
## Steuerungsübersicht für Hilfeszene und Pausenmenü (Port von ui/common/helpContent.js, Texte wortgleich).

## Abschnitte: `title` und `rows` mit `[Taste, Wirkung]`.
const SECTIONS: Array[Dictionary] = [
	{
		"title": "MAUS",
		"rows": [
			["Linksklick", "Einheit / Gebäude wählen"],
			["Rahmen ziehen", "Mehrere Einheiten wählen"],
			["Doppelklick", "Alle dieses Typs auf dem Schirm"],
			["Linksklick Boden", "Bewegen"],
			["Linksklick Feind", "Angreifen"],
			["Ernter > Kristalle", "Ernten"],
			["MBF erneut klicken", "Bauhof entfalten"],
			["Techniker > Feind", "Gebäude erobern"],
			["Rechtsklick", "Abwählen / Abbrechen"],
			["Shift + Klick", "Einheit hinzufügen"],
		],
	},
	{
		"title": "TASTATUR",
		"rows": [
			["Pfeiltasten", "Karte scrollen"],
			["Strg/Shift + 1-9", "Gruppe speichern"],
			["1-9", "Gruppe wählen (2x: zentrieren)"],
			["S", "Stopp"],
			["A", "Angriffsbewegung"],
			["D", "MBF entfalten"],
			["H / Pos1", "Zur Basis"],
			["Leertaste", "Zum letzten Alarm"],
			["+ / -", "Spieltempo"],
			["P", "Pause"],
			["Esc", "Menü"],
		],
	},
]

const TIPS: Array[String] = [
	"Seitenleiste: Linksklick baut, Rechtsklick bricht ab. Fertige Gebäude anklicken und platzieren.",
	"Gebäude nur auf Fels- oder festem Boden in der Nähe Ihrer Basis. Kraftwerke versorgen alles mit Energie.",
	"Touch: Tippen = Klick, Zwei-Finger-Ziehen = Scrollen, Lange drücken = Abwählen.",
]


## Zeichnet die Übersicht in ein Rechteck (`area`: Position und Breite zählen).
static func draw(canvas: CanvasItem, painter: UiPainter, area: Rect2i) -> void:
	var col_w := (area.size.x - 10) >> 1
	for i in SECTIONS.size():
		var sec: Dictionary = SECTIONS[i]
		var cx := area.position.x + i * (col_w + 10)
		painter.caption(canvas, Vector2(cx, area.position.y), col_w, String(sec["title"]))
		var rows: Array = sec["rows"]
		for r in rows.size():
			var row: Array = rows[r]
			var ry := area.position.y + 14 + r * 11
			painter.font.draw(canvas, String(row[0]), Vector2(cx, ry), UiPainter.plain("amber"))
			painter.font.draw(canvas, String(row[1]), Vector2(cx + 96, ry), UiPainter.plain("text"))
	var ty := area.position.y + 14 + 11 * 11 + 6
	for tip in TIPS:
		ty += 10 * painter.font.draw_wrapped(canvas, tip, Vector2(area.position.x, ty), area.size.x, UiPainter.plain("cyanDim")) + 2
