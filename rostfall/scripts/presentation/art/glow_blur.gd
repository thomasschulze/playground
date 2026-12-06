class_name GlowBlur
extends RefCounted
## Leuchtebene eines Sprites (glowCanvas in JS): Gauß-Weichzeichnung 3 px und 1 px, je mit 0,9 Deckkraft, darüber das scharfe Bild
## (`source-over`). Gerechnet vormultipliziert in Fließkomma; außerhalb des Bilds zählt transparent wie bei der Canvas-Filterkette.

const PASSES := [[3.0, 0.9], [1.0, 0.9], [0.0, 1.0]]


static func _kernel(sigma: float) -> PackedFloat32Array:
	var radius := ceili(sigma * 3.0)
	var k := PackedFloat32Array()
	var total := 0.0
	for i in range(-radius, radius + 1):
		var v := exp(-(i * i) / (2.0 * sigma * sigma))
		k.append(v)
		total += v
	for i in k.size():
		k[i] /= total
	return k


## Vormultiplizierte RGBA-Kanäle (je w*h Werte 0–1) in x- und y-Richtung falten.
static func _blur(src: PackedFloat32Array, w: int, h: int, sigma: float) -> PackedFloat32Array:
	var k := _kernel(sigma)
	var radius := (k.size() - 1) / 2
	var tmp := PackedFloat32Array()
	tmp.resize(src.size())
	var out := PackedFloat32Array()
	out.resize(src.size())
	for y in h:
		for x in w:
			for c in 4:
				var acc := 0.0
				for i in k.size():
					var sx := x + i - radius
					if sx >= 0 and sx < w:
						acc += src[(y * w + sx) * 4 + c] * k[i]
				tmp[(y * w + x) * 4 + c] = acc
	for y in h:
		for x in w:
			for c in 4:
				var acc := 0.0
				for i in k.size():
					var sy := y + i - radius
					if sy >= 0 and sy < h:
						acc += tmp[(sy * w + x) * 4 + c] * k[i]
				out[(y * w + x) * 4 + c] = acc
	return out


## Fertige Leuchtebene als Bild (RGBA8, nicht vormultipliziert).
static func compose(g: PixelBuffer) -> Image:
	var w := g.w
	var h := g.h
	var base := PackedFloat32Array()
	base.resize(w * h * 4)
	for i in w * h:
		var a := g.d[i * 4 + 3] / 255.0
		base[i * 4] = g.d[i * 4] / 255.0 * a
		base[i * 4 + 1] = g.d[i * 4 + 1] / 255.0 * a
		base[i * 4 + 2] = g.d[i * 4 + 2] / 255.0 * a
		base[i * 4 + 3] = a
	var acc := PackedFloat32Array()
	acc.resize(w * h * 4)
	for pass_spec: Array in PASSES:
		var sigma: float = pass_spec[0]
		var alpha: float = pass_spec[1]
		var layer := base if sigma == 0.0 else _blur(base, w, h, sigma)
		for i in w * h:
			var la: float = layer[i * 4 + 3] * alpha
			var keep := 1.0 - la
			for c in 3:
				acc[i * 4 + c] = layer[i * 4 + c] * alpha + acc[i * 4 + c] * keep
			acc[i * 4 + 3] = la + acc[i * 4 + 3] * keep
	var bytes := PackedByteArray()
	bytes.resize(w * h * 4)
	for i in w * h:
		var a: float = acc[i * 4 + 3]
		if a <= 0.0:
			continue
		for c in 3:
			bytes[i * 4 + c] = PixelBuffer.round_to_byte(acc[i * 4 + c] / a * 255.0)
		bytes[i * 4 + 3] = PixelBuffer.round_to_byte(a * 255.0)
	return Image.create_from_data(w, h, false, Image.FORMAT_RGBA8, bytes)
