class_name Logo
extends Node2D
## Klobiges Pixel-Logo aus der Bitmap-Schrift (Port von ui/common/Logo.js): Jedes Schriftpixel wird ein schattierter
## Metallblock mit senkrechtem Farbverlauf, dunkler Kontur und Schlagschatten. Dazu ein gelegentlicher Glanz-Streifen
## (additiv, per Shader). Der Knoten liegt links oben im Logo; `place` zentriert es.

const GRADIENT: Array[Color] = [
	Color("#fff4c4"), Color("#ffe08a"), Color("#f6c04e"), Color("#f2a83a"), Color("#de8a26"),
	Color("#b8681c"), Color("#8a4614"), Color("#5a2a0c"), Color("#3a1a08"),
]
const OUTLINE := Color("#07080b")
const BLOCK := 5
const OVERLAP := 14
const CENTER_X := 320.0
const GLINT_PERIOD := 5.0
const GLINT_LENGTH := 1.1

const GLINT_SHADER := """
shader_type canvas_item;
render_mode blend_add;
uniform float sx = -100.0;
uniform float band_h = 100.0;
uniform vec2 tex_size = vec2(100.0, 100.0);
void fragment() {
	vec4 t = texture(TEXTURE, UV);
	float u = UV.x * tex_size.x + 40.0 * UV.y * tex_size.y / band_h;
	float lit = step(sx, u) * step(u, sx + 10.0);
	COLOR = vec4(mix(t.rgb, vec3(1.0), 0.75 * lit), t.a * 0.6);
}
"""

var logo_size: Vector2i = Vector2i.ZERO

var _left: int = 0
var _body: Sprite2D
var _glint: Sprite2D
var _material: ShaderMaterial
var _glint_width: float = 0.0


func _init(font: PixelFont) -> void:
	var line1 := render_line(font, "STELLAR", BLOCK)
	var line2 := render_line(font, "DOMINION", BLOCK)
	var l2_y := line1.get_height() - OVERLAP
	var x1 := GfxMath.js_round(CENTER_X - line1.get_width() / 2.0)
	var x2 := GfxMath.js_round(CENTER_X - line2.get_width() / 2.0)
	_left = mini(x1, x2)
	var width := maxi(x1 + line1.get_width(), x2 + line2.get_width()) - _left
	var combined := Image.create(width, l2_y + line2.get_height(), false, Image.FORMAT_RGBA8)
	combined.blend_rect(line1, Rect2i(Vector2i.ZERO, line1.get_size()), Vector2i(x1 - _left, 0))
	combined.blend_rect(line2, Rect2i(Vector2i.ZERO, line2.get_size()), Vector2i(x2 - _left, l2_y))
	logo_size = combined.get_size()
	_glint_width = float(maxi(line1.get_width(), line2.get_width())) + 40.0
	var texture := ImageTexture.create_from_image(combined)
	_body = Sprite2D.new()
	_body.texture = texture
	_body.centered = false
	add_child(_body)
	var shader := Shader.new()
	shader.code = GLINT_SHADER
	_material = ShaderMaterial.new()
	_material.shader = shader
	_material.set_shader_parameter("band_h", float(logo_size.y + 20))
	_material.set_shader_parameter("tex_size", Vector2(logo_size))
	_glint = Sprite2D.new()
	_glint.texture = texture
	_glint.centered = false
	_glint.material = _material
	_glint.visible = false
	add_child(_glint)


## Setzt die obere Kante auf `y`; waagerecht liegt das Logo mittig im Bildschirm.
func place(y: float) -> void:
	position = Vector2(_left, y)


## Spielt den Glanz-Streifen zur Szenenzeit `time` (alle 5 s, 1,1 s lang).
func set_time(time: float) -> void:
	var phase := fposmod(time, GLINT_PERIOD) / GLINT_LENGTH
	_glint.visible = phase < 1.0
	if _glint.visible:
		_material.set_shader_parameter("sx", -40.0 + phase * (_glint_width + 80.0))


## Eine Logozeile als Bild: Schriftpixel → Blöcke mit Verlauf, Kontur und Schatten.
static func render_line(font: PixelFont, text: String, block: int) -> Image:
	var w1 := font.measure(text) + 2
	var h1 := 12
	var mask := font.render_mask(text, w1, h1, Vector2i(1, 1))
	var lit := func(x: int, y: int) -> bool:
		return x >= 0 and y >= 0 and x < w1 and y < h1 and mask.get_pixel(x, y).a > 0.5
	var top := h1
	var bottom := 0
	for y in h1:
		for x in w1:
			if lit.call(x, y):
				top = mini(top, y)
				bottom = maxi(bottom, y)
	var rows := maxi(1, bottom - top + 1)
	var pad := 3
	var out := Image.create(w1 * block + pad * 2 + block, h1 * block + pad * 2 + block, false, Image.FORMAT_RGBA8)
	var shadow := Color(0, 0, 0, 0.55)
	for y in h1:
		for x in w1:
			if lit.call(x, y):
				out.fill_rect(Rect2i(pad + x * block + block, pad + y * block + block, block, block), shadow)
	for y in h1:
		for x in w1:
			if lit.call(x, y):
				out.fill_rect(Rect2i(pad + x * block - 2, pad + y * block - 2, block + 4, block + 4), OUTLINE)
	var last := GRADIENT.size() - 1
	for y in h1:
		for x in w1:
			if not lit.call(x, y):
				continue
			var gi := mini(last, floori(float(y - top) / rows * last + 0.5))
			var bx := pad + x * block
			var by := pad + y * block
			out.fill_rect(Rect2i(bx, by, block, block), GRADIENT[gi])
			if not lit.call(x, y - 1):
				out.fill_rect(Rect2i(bx, by, block, 1), GRADIENT[maxi(0, gi - 2)])
			if not lit.call(x - 1, y):
				out.fill_rect(Rect2i(bx, by, 1, block), GRADIENT[maxi(0, gi - 1)])
			if not lit.call(x, y + 1):
				out.fill_rect(Rect2i(bx, by + block - 1, block, 1), GRADIENT[mini(last, gi + 3)])
			if not lit.call(x + 1, y):
				out.fill_rect(Rect2i(bx + block - 1, by, 1, block), GRADIENT[mini(last, gi + 2)])
	return out
