class_name OverlayState
extends RefCounted
## Zeiger- und Zielzustand der Oberfläche (gültige Ziele, Flächenziel, Pfadvorschau, Hover-Feld und -Akteur).
## Einziger Schreiber ist der InputController; OverlayLayer, WorldUiLayer und das HUD lesen nur. Gehört der Kompositionswurzel,
## nicht einer Zeichenebene – so hängen HUD und Eingabe nicht an der Weltansicht.

const COLOR_TARGET := Color("#ffd24a")

var valid: Array[Vector2i] = []
var aoe: Array[Vector2i] = []
var path: Array[Vector2i] = []
var has_hover := false
var hover := Vector2i.ZERO
var color := COLOR_TARGET
var hover_actor: Actor = null


## Zielmodus beendet: gültige Felder, Fläche und Pfad weg.
func clear_targeting() -> void:
	valid = []
	aoe = []
	path = []


## Zeiger verlassen: Hover und Pfad weg; die Fläche bleibt, solange ein Zielmodus läuft.
func clear_hover(keep_aoe: bool) -> void:
	has_hover = false
	hover_actor = null
	path = []
	if not keep_aoe:
		aoe = []


func clear_all() -> void:
	clear_targeting()
	has_hover = false
	hover_actor = null


func set_hover(tile: Vector2i, p_color: Color, actor: Actor) -> void:
	has_hover = true
	hover = tile
	color = p_color
	hover_actor = actor
