class_name ViewOptions
extends RefCounted
## Darstellungsoptionen der Weltansicht je Bild (`WorldView.set_view`): wer betrachtet, was ist gewählt oder überfahren und
## ob eine Platzierungsvorschau erscheint. Die Vorgaben zeigen eine Ansicht ohne Auswahl und ohne Vorschau.

## Der betrachtende Spieler (Nebel, Bündnisse)
var player: int = 0
## Gewählte Entity-Ids als Menge (id → true)
var selection: Dictionary = {}
## Entity unter dem Zeiger oder 0
var hover_id: int = 0
## Platzierungsvorschau oder null
var placement: PlacementPreview = null
## Lebensbalken aller Entities zeigen (nicht nur der gewählten/überfahrenen)
var show_health_all: bool = false
