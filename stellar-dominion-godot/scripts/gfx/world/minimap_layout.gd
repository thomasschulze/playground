class_name MinimapLayout
extends RefCounted
## Wo das Kartenbild in einem Minimap-Rechteck liegt: linke obere Ecke, Größe in Pixeln und Maßstab (Pixel je Kachel).
## Zeichnen und Umrechnungen (Klick → Kachel, Ping → Pixel) benutzen dieselbe Rechnung.

## Linke obere Ecke des Kartenbilds in Bildschirmpixeln
var origin: Vector2
## Größe des gezeichneten Kartenbilds in Pixeln
var size: Vector2i
## Pixel je Kachel
var scale: float


func _init(image_origin: Vector2, image_size: Vector2i, pixels_per_tile: float) -> void:
	origin = image_origin
	size = image_size
	scale = pixels_per_tile


## Das Rechteck des Kartenbilds auf dem Bildschirm.
func image_rect() -> Rect2:
	return Rect2(origin, Vector2(size))

