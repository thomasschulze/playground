class_name DashStyle
extends RefCounted
## Darstellung einer gestrichelten Pixellinie (`Frames.draw_dashed_line`): Farbe, Strich- und Lückenlänge in Pixeln und die
## Verschiebung des Musters (lässt es wandern). Unveränderlich nach dem Bau.

var color: Color
var dash: int
var gap: int
var offset: float


func _init(line_color: Color, dash_length: int = 3, gap_length: int = 3, pattern_offset: float = 0.0) -> void:
	color = line_color
	dash = dash_length
	gap = gap_length
	offset = pattern_offset
