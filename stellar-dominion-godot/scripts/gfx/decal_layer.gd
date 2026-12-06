class_name DecalLayer
extends RefCounted
## Dauerhafte Spuren (Brandflecken, Trümmer) auf dem Gelände: ein transparentes Bild in Kartengröße,
## das gebündelt (höchstens alle `FLUSH_INTERVAL` s) zur Textur hochgeladen wird.

const FLUSH_INTERVAL := 0.2

var texture: ImageTexture
var _image: Image
var _dirty := false
var _since_flush := 0.0
var _page_images: Dictionary = {}


func _init(width_px: int, height_px: int) -> void:
	_image = Image.create(width_px, height_px, false, Image.FORMAT_RGBA8)
	texture = ImageTexture.create_from_image(_image)


func size() -> Vector2i:
	return Vector2i(_image.get_width(), _image.get_height())


## Legt einen Sprite so auf, dass sein Anker auf (x, y) liegt (Quelle-über-Ziel wie `drawImage`).
func blit(frame: AtlasFrame, x: float, y: float) -> void:
	if frame == null:
		return
	var tex := frame.texture
	var page := tex.atlas
	var src: Image = _page_images.get(page.get_instance_id())
	if src == null:
		src = page.get_image()
		if src.is_compressed():
			src.decompress()
		if src.get_format() != Image.FORMAT_RGBA8:
			src.convert(Image.FORMAT_RGBA8)
		_page_images[page.get_instance_id()] = src
	var dst := Vector2i(roundi(x - frame.ox), roundi(y - frame.oy))
	_image.blend_rect(src, Rect2i(tex.region), dst)
	_dirty = true


func fill_rect(rect: Rect2i, color: Color) -> void:
	var r := rect.intersection(Rect2i(Vector2i.ZERO, size()))
	if r.size.x <= 0 or r.size.y <= 0:
		return
	for yy in range(r.position.y, r.end.y):
		for xx in range(r.position.x, r.end.x):
			_image.set_pixel(xx, yy, color)
	_dirty = true


func update(dt: float) -> void:
	_since_flush += dt
	if _dirty and _since_flush >= FLUSH_INTERVAL:
		texture.update(_image)
		_dirty = false
		_since_flush = 0.0


## Sofort hochladen (Tests, Screenshots).
func flush() -> void:
	if _dirty:
		texture.update(_image)
		_dirty = false


func get_pixel(x: int, y: int) -> Color:
	return _image.get_pixel(x, y)
