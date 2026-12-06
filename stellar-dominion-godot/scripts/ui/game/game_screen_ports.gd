class_name GameScreenPorts
extends ServicePorts
## Die Schnittstellen, die das `GameScreenModel` und seine Teile (Controller, Seitenleiste, Pausenmenü) von außen brauchen
## (statt der ganzen `Services`-Tasche): die gemeinsamen Ports plus Zeichenmittel und Weltansicht. Alle Felder haben
## Null-Objekt-Vorgaben, außer `painter` (für Pausenmenü und Textumbruch): Tests setzen nur, was sie prüfen.

## Zeichenmittel (der Pixel-Font steckt darin: `painter.font`)
var painter: UiPainter
## Weltansicht (Effekte, Radar); Null-Objekt ohne Renderer
var world_view: WorldViewPort = WorldViewPort.new()


func _init(ui_painter: UiPainter = null) -> void:
	painter = ui_painter
