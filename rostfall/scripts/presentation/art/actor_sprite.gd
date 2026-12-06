class_name ActorSprite
extends RefCounted
## Sprite-Container des Generators: Farbpuffer `b` plus Leuchtpuffer `g` (Augen, LEDs, Plasma) – `Sprite` in src/render/art/actors.js.

var w: int
var h: int
var color: PixelBuffer  ## Farbebene
var glow_layer: PixelBuffer  ## Leuchtebene (vor dem Weichzeichnen)


func _init(p_w: int, p_h: int) -> void:
	w = p_w
	h = p_h
	color = PixelBuffer.new(p_w, p_h)
	glow_layer = PixelBuffer.new(p_w, p_h)


## Leuchtpunkt: erscheint im Farb- und im Leuchtpuffer.
func glow(x: float, y: float, c: Variant, a: int = 255) -> void:
	color.plot(x, y, c, a)
	glow_layer.plot(x, y, c, a)


func _alpha(src: PackedByteArray, x: int, y: int) -> int:
	if x < 0 or y < 0 or x >= color.w or y >= color.h:
		return 0
	return src[(y * color.w + x) * 4 + 3]


## Automatisches Licht: Kanten zur Lichtquelle (oben links) heller, abgewandte dunkler – gibt jedem Sprite Volumen.
func rim() -> void:
	var src := color.d.duplicate()
	for y in color.h:
		for x in color.w:
			var i := (y * color.w + x) * 4
			if src[i + 3] < 200:
				continue
			var lit := _alpha(src, x, y - 1) < 40 or _alpha(src, x - 1, y) < 40
			var dark := _alpha(src, x, y + 1) < 40 or _alpha(src, x + 1, y) < 40
			if lit and not dark:
				for k in 3:
					color.d[i + k] = PixelBuffer.round_to_byte(minf(255.0, src[i + k] * 1.2 + 10.0))
			elif dark and not lit:
				for k in 3:
					color.d[i + k] = PixelBuffer.round_to_byte(src[i + k] * 0.8)


func finish() -> ActorSprite:
	rim()
	color.outline(0.3)
	return self
