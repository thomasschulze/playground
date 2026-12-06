class_name AtlasFrame
extends RefCounted
## Ein gebackener Sprite: Textur-Ausschnitt, Anker (ox/oy, wie `Sprite` im JS) und optionale Meta-Daten
## (Gebäude: `lights`, `anchors`; Kristalle: `tips`).

var texture: AtlasTexture
var ox: int
var oy: int
var meta: Dictionary


func _init(tex: AtlasTexture, anchor_x: int, anchor_y: int, frame_meta: Dictionary) -> void:
	texture = tex
	ox = anchor_x
	oy = anchor_y
	meta = frame_meta


func size() -> Vector2i:
	return Vector2i(texture.get_width(), texture.get_height())


## Zeichnet den Sprite so, dass sein Anker auf `pos` liegt (gerundet wie `Sprite.draw` im JS).
func draw(canvas: CanvasItem, pos: Vector2, modulate: Color = Color.WHITE) -> void:
	canvas.draw_texture(texture, Vector2(roundf(pos.x - ox), roundf(pos.y - oy)), modulate)
