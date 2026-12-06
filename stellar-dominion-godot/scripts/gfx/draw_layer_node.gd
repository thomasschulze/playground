class_name DrawLayerNode
extends Node2D
## Eine Zeichenebene: ruft beim Neuzeichnen den gesetzten Maler auf. Welt und Szenen schichten damit ihre Ebenen
## (Hintergrund, Planeten als eigene Knoten, Vordergrund) über die Kindreihenfolge bzw. `z_index`.

## `(canvas: CanvasItem) -> void`
var painter: Callable


## Legt eine Ebene mit diesem Maler und `z_index` als letztes Kind von `parent` an (die einzige Stelle dieser Boilerplate).
static func attach(parent: Node, painter_callable: Callable, z: int = 0) -> DrawLayerNode:
	var layer := DrawLayerNode.new()
	layer.painter = painter_callable
	layer.z_index = z
	parent.add_child(layer)
	return layer


func _draw() -> void:
	if painter.is_valid():
		painter.call(self)
