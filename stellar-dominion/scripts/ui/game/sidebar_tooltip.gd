class_name SidebarTooltip
extends RefCounted
## Inhalt des Tooltips der Seitenleiste: Überschrift, weitere Zeilen und die Höhe (y), an der er verankert wird.

## Eine Zeile unter der Überschrift: Text und Farbname der UI-Palette (`UiPainter.color_named`).
class Line:
	extends RefCounted
	var text: String
	var color: String

	func _init(line_text: String, palette_color: String) -> void:
		text = line_text
		color = palette_color


## Ankerhöhe in Bildschirmpixeln (Oberkante des überfahrenen Elements)
var y: int
var title: String
var lines: Array[Line] = []


func _init(anchor_y: int, tip_title: String) -> void:
	y = anchor_y
	title = tip_title


func add_line(text: String, color: String) -> void:
	lines.append(Line.new(text, color))
