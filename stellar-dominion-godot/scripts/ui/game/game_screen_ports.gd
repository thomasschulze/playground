class_name GameScreenPorts
extends ServicePorts
## Die Schnittstellen, die das `GameScreenModel` und seine Teile (Controller, Seitenleiste, Pausenmenü) von außen brauchen
## (statt der ganzen `Services`-Tasche): die gemeinsamen Ports plus Zeichenmittel und Weltansicht. Alle Felder haben
## Null-Objekt-Vorgaben, außer `painter` (für das Pausenmenü): Tests setzen nur, was sie prüfen.

## Zeichenmittel (Pausenmenü); gemessen und umbrochen wird über `text`, nicht über den Pixel-Font im Painter
var painter: UiPainter
## Textbreite und Zeilenumbruch (Nachrichtenprotokoll); Null-Objekt ohne Umbruch
var text: TextMetricsPort = TextMetricsPort.new()
## Weltansicht (Effekte, Radar); Null-Objekt ohne Renderer
var world_view: WorldViewPort = WorldViewPort.new()


func _init(ui_painter: UiPainter = null) -> void:
	painter = ui_painter
