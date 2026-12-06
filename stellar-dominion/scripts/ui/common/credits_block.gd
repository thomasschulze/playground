class_name CreditsBlock
extends RefCounted
## Abspanntext und seine Zeichnung (Port von CREDITS_TEXT/drawCreditsBlock aus ui/scenes/InfoScenes.js).

## `[Text, Stil]` mit Stil `title`, `sub`, `head`, `text` oder leer.
const LINES: Array[Array] = [
	["STELLAR DOMINION", "title"],
	["Die Eroberung der Randwelten", "sub"],
	["", ""],
	["EIN ECHTZEIT-STRATEGIESPIEL", "head"],
	["inspiriert von Dune II und Command & Conquer", "text"],
	["", ""],
	["SPIELDESIGN, PROGRAMMIERUNG, GRAFIK UND MUSIK", "head"],
	["Entwickelt mit Claude (Anthropic)", "text"],
	["Alle Grafiken, Klänge und Melodien werden", "text"],
	["zur Laufzeit prozedural erzeugt.", "text"],
	["", ""],
	["TECHNIK", "head"],
	["Godot 4 · GDScript · gebackene Pixel-Assets", "text"],
	["Deterministische Simulation mit 60 Takten pro Sekunde", "text"],
	["", ""],
	["DANK", "head"],
	["An alle Kommandanten, die je einen Sandwurm", "text"],
	["auf ein Erntefahrzeug zukommen sahen.", "text"],
	["", ""],
	["Für die Allianz!", "sub"],
]


## Zeichnet den Block ab `top_y` und liefert seine Gesamthöhe.
static func draw(canvas: CanvasItem, painter: UiPainter, top_y: float) -> float:
	var y := top_y
	for line in LINES:
		var text: String = line[0]
		match String(line[1]):
			"title":
				painter.font.draw(canvas, text, Vector2(320, y), UiPainter.shadowed("amber").with_align(HORIZONTAL_ALIGNMENT_CENTER).with_scale(3))
				y += 34
			"sub":
				painter.font.draw(canvas, text, Vector2(320, y), UiPainter.shadowed("cyan").with_align(HORIZONTAL_ALIGNMENT_CENTER))
				y += 16
			"head":
				painter.font.draw(canvas, text, Vector2(320, y), UiPainter.plain("amberDim").with_align(HORIZONTAL_ALIGNMENT_CENTER))
				y += 14
			_:
				if text != "":
					painter.font.draw(canvas, text, Vector2(320, y), UiPainter.plain("text").with_align(HORIZONTAL_ALIGNMENT_CENTER))
				y += 12
	return y - top_y
