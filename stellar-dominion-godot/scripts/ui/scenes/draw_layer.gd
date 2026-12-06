class_name DrawLayer
extends Node2D
## Eine Zeichenebene: ruft beim Neuzeichnen den gesetzten Maler auf. Szenen schichten damit Hintergrund,
## Planeten (eigene Knoten) und Vordergrund über `z_index`.

## `(canvas: CanvasItem) -> void`
var painter: Callable


func _draw() -> void:
	if painter.is_valid():
		painter.call(self)
