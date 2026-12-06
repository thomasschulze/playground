class_name DrawLayerNode
extends Node2D
## Eine Zeichenebene: ruft beim Neuzeichnen den gesetzten Maler auf. Welt und Szenen schichten damit ihre Ebenen
## (Hintergrund, Planeten als eigene Knoten, Vordergrund) über die Kindreihenfolge bzw. `z_index`.

## `(canvas: CanvasItem) -> void`
var painter: Callable


func _draw() -> void:
	if painter.is_valid():
		painter.call(self)
