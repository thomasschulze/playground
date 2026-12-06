class_name PixelColor
extends RefCounted
## Farbhelfer des Pixel-Generators (src/render/pixel.js): Hex → RGB (0–255 als Vector3), Farbrampen mit Farbtonverschiebung, Mischen.
## Farben sind `Vector3` (r, g, b in 0–255, unquantisiert), damit die Rechnung wie in JS (Doubles) läuft.


## "#rgb"/"#rrggbb" → Vector3 (0–255). Ein Vector3 wird unverändert durchgereicht (JS: `hex` ließ Arrays durch), ein Godot-`Color`
## (0–1) wird auf 0–255 skaliert. Alles andere ist ein Programmierfehler und wird gemeldet.
static func hex(c: Variant) -> Vector3:
	if c is Vector3:
		return c
	if c is Color:
		return Vector3(c.r * 255.0, c.g * 255.0, c.b * 255.0)
	if not c is String:
		push_error("PixelColor.hex: unbekannter Farbwert %s" % str(c))
		return Vector3.ZERO
	var v: String = String(c).replace("#", "")
	if v.length() != 3 and v.length() != 6:
		push_error("PixelColor.hex: ungültige Farbe „%s“" % c)
		return Vector3.ZERO
	if v.length() == 3:
		v = v[0] + v[0] + v[1] + v[1] + v[2] + v[2]
	return Vector3(v.substr(0, 2).hex_to_int(), v.substr(2, 2).hex_to_int(), v.substr(4, 2).hex_to_int())


static func _rgb2hsl(c: Vector3) -> Vector3:
	var r := c.x / 255.0
	var g := c.y / 255.0
	var b := c.z / 255.0
	var mx := maxf(r, maxf(g, b))
	var mn := minf(r, minf(g, b))
	var h := 0.0
	var s := 0.0
	var l := (mx + mn) / 2.0
	if mx != mn:
		var d := mx - mn
		s = d / (2.0 - mx - mn) if l > 0.5 else d / (mx + mn)
		if mx == r:
			h = (g - b) / d + (6.0 if g < b else 0.0)
		elif mx == g:
			h = (b - r) / d + 2.0
		else:
			h = (r - g) / d + 4.0
		h /= 6.0
	return Vector3(h, s, l)


static func _hue(p: float, q: float, t0: float) -> float:
	var t := fmod(t0 + 1.0, 1.0)
	if t < 1.0 / 6.0:
		return p + (q - p) * 6.0 * t
	if t < 1.0 / 2.0:
		return q
	if t < 2.0 / 3.0:
		return p + (q - p) * (2.0 / 3.0 - t) * 6.0
	return p


static func _hsl2rgb(hsl: Vector3) -> Vector3:
	var h := hsl.x
	var s := hsl.y
	var l := hsl.z
	if s == 0.0:
		return Vector3(l * 255.0, l * 255.0, l * 255.0)
	var q := l * (1.0 + s) if l < 0.5 else l + s - l * s
	var p := 2.0 * l - q
	return Vector3(_hue(p, q, h + 1.0 / 3.0) * 255.0, _hue(p, q, h) * 255.0, _hue(p, q, h - 1.0 / 3.0) * 255.0)


## Farbtonverschobene Rampe (Schatten kühler und gesättigter, Licht wärmer) mit `steps` Farben, Reihenfolge dunkel → hell.
static func make_ramp(base: Variant, steps: int = 4) -> Array[Vector3]:
	var hsl := _rgb2hsl(hex(base))
	var out: Array[Vector3] = []
	for i in steps:
		var t := 0.5 if steps == 1 else float(i) / float(steps - 1)
		var shift := (0.5 - t) * 0.045
		var hh := fmod(hsl.x + (1.0 if t < 0.5 else -1.0) * absf(shift) * (-1.0 if t < 0.5 else 1.0) + 1.0, 1.0)
		var ll := minf(0.95, maxf(0.04, hsl.z + (t - 0.45) * 0.42))
		var ss := minf(1.0, hsl.y * (0.85 + (0.5 - t) * 0.5 + 0.2))
		out.append(_hsl2rgb(Vector3(hh, ss, ll)))
	return out


static func mix(a: Variant, b: Variant, t: float) -> Vector3:
	var ca := hex(a)
	var cb := hex(b)
	return ca + (cb - ca) * t
