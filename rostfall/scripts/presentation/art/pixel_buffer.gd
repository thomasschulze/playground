class_name PixelBuffer
extends RefCounted
## RGBA-Pixelpuffer mit den Zeichenwerkzeugen aus src/render/pixel.js (Punkt, Rechteck, Linie, Scheibe, Polygon, Formschattierung,
## Outline). Rundet beim Schreiben wie `Uint8ClampedArray` (kaufmännisch zur geraden Zahl), damit die Ausgabe zum Browser passt.

var w: int
var h: int
var d: PackedByteArray


func _init(p_w: int, p_h: int) -> void:
	w = p_w
	h = p_h
	d = PackedByteArray()
	d.resize(p_w * p_h * 4)


## ToUint8Clamp: auf 0–255 begrenzen, Halbe zur geraden Zahl runden.
static func round_to_byte(v: float) -> int:
	if not (v > 0.0):
		return 0
	if v >= 255.0:
		return 255
	var f := floorf(v)
	var diff := v - f
	if diff < 0.5:
		return int(f)
	if diff > 0.5:
		return int(f) + 1
	return int(f) if int(f) % 2 == 0 else int(f) + 1


func in_bounds(x: int, y: int) -> bool:
	return x >= 0 and y >= 0 and x < w and y < h


## Setzt einen Pixel; Koordinaten werden wie `x |= 0` abgeschnitten, `a` < 255 mischt über den vorhandenen Pixel.
func plot(x: float, y: float, c: Variant, a: int = 255) -> void:
	var xi := int(x)
	var yi := int(y)
	if not in_bounds(xi, yi):
		return
	var col := PixelColor.hex(c)
	var i := (yi * w + xi) * 4
	if a >= 255:
		d[i] = round_to_byte(col.x)
		d[i + 1] = round_to_byte(col.y)
		d[i + 2] = round_to_byte(col.z)
		d[i + 3] = 255
		return
	var a0 := d[i + 3] / 255.0
	var a1 := a / 255.0
	var ao := a1 + a0 * (1.0 - a1)
	if ao <= 0.0:
		return
	d[i] = round_to_byte((col.x * a1 + d[i] * a0 * (1.0 - a1)) / ao)
	d[i + 1] = round_to_byte((col.y * a1 + d[i + 1] * a0 * (1.0 - a1)) / ao)
	d[i + 2] = round_to_byte((col.z * a1 + d[i + 2] * a0 * (1.0 - a1)) / ao)
	d[i + 3] = round_to_byte(ao * 255.0)


func alpha_at(x: int, y: int) -> int:
	return d[(y * w + x) * 4 + 3] if in_bounds(x, y) else 0


func rect(x: int, y: int, rw: int, rh: int, c: Variant, a: int = 255) -> void:
	for j in rh:
		for i in rw:
			plot(x + i, y + j, c, a)


func hline(x: int, y: int, len: int, c: Variant, a: int = 255) -> void:
	rect(x, y, len, 1, c, a)


func vline(x: int, y: int, len: int, c: Variant, a: int = 255) -> void:
	rect(x, y, 1, len, c, a)


## Bresenham-Linie; Endpunkte werden wie `Math.round` gerundet, `th` > 1 zeichnet Quadrate.
func line(x0f: float, y0f: float, x1f: float, y1f: float, c: Variant, th: int = 1, a: int = 255) -> void:
	var x0 := floori(x0f + 0.5)
	var y0 := floori(y0f + 0.5)
	var x1 := floori(x1f + 0.5)
	var y1 := floori(y1f + 0.5)
	var dx := absi(x1 - x0)
	var dy := absi(y1 - y0)
	var sx := 1 if x0 < x1 else -1
	var sy := 1 if y0 < y1 else -1
	var err := dx - dy
	while true:
		if th <= 1:
			plot(x0, y0, c, a)
		else:
			rect(x0 - ((th - 1) >> 1), y0 - ((th - 1) >> 1), th, th, c, a)
		if x0 == x1 and y0 == y1:
			break
		var e2 := err * 2
		if e2 > -dy:
			err -= dy
			x0 += sx
		if e2 < dx:
			err += dx
			y0 += sy


func fill_mask(m: PixelMask, c: Variant, a: int = 255) -> void:
	for y in m.h:
		for x in m.w:
			if m.d[y * m.w + x] != 0:
				plot(x, y, c, a)


func disc(cx: float, cy: float, r: float, c: Variant, a: int = 255) -> void:
	fill_mask(PixelMask.ellipse(w, h, cx, cy, r, r), c, a)


func ellipse(cx: float, cy: float, rx: float, ry: float, c: Variant, a: int = 255) -> void:
	fill_mask(PixelMask.ellipse(w, h, cx, cy, rx, ry), c, a)


func poly(pts: Array, c: Variant, a: int = 255) -> void:
	fill_mask(PixelMask.poly(w, h, pts), c, a)


## Formschattierung mit Licht von links oben: Pixel nahe der Lichtkante werden hell, nahe der Schattenkante dunkel.
## `ramp` = 3–5 Farben dunkel → hell.
func shade_mask(m: PixelMask, ramp: Array[Vector3], depth: int = 3, dither: bool = false) -> void:
	var n := ramp.size()
	for y in m.h:
		for x in m.w:
			if m.d[y * m.w + x] == 0:
				continue
			var a := 0
			var b := 0
			while a < depth and m.get_at(x - (a + 1), y - (a + 1)):
				a += 1
			while b < depth and m.get_at(x + (b + 1), y + (b + 1)):
				b += 1
			var t := float((b - a) + depth) / float(2 * depth)
			if dither and ((x + y) & 1) == 0:
				t += 0.12
			elif dither:
				t -= 0.04
			plot(x, y, ramp[maxi(0, mini(n - 1, floori(t * n)))])


func shade_rect(x: int, y: int, rw: int, rh: int, ramp: Array[Vector3], depth: int = 3, dither: bool = false) -> void:
	shade_mask(PixelMask.rect(w, h, x, y, rw, rh), ramp, depth, dither)


func shade_ellipse(cx: float, cy: float, rx: float, ry: float, ramp: Array[Vector3], depth: int = 3) -> void:
	shade_mask(PixelMask.ellipse(w, h, cx, cy, rx, ry), ramp, depth)


func shade_poly(pts: Array, ramp: Array[Vector3], depth: int = 3) -> void:
	shade_mask(PixelMask.poly(w, h, pts), ramp, depth)


## Outline in einer dunklen Version der Nachbarfarbe (`color` erzwingt eine feste Farbe).
func outline(strength: float = 0.32, color: Variant = null, diagonal: bool = false) -> void:
	var src := d.duplicate()
	var dirs: Array[Vector2i] = [Vector2i(1, 0), Vector2i(-1, 0), Vector2i(0, 1), Vector2i(0, -1)]
	if diagonal:
		dirs.append_array([Vector2i(1, 1), Vector2i(-1, -1), Vector2i(1, -1), Vector2i(-1, 1)])
	for y in h:
		for x in w:
			if _a(src, x, y) > 40:
				continue
			var r := 0.0
			var g := 0.0
			var b := 0.0
			var n := 0
			for dir in dirs:
				if _a(src, x + dir.x, y + dir.y) > 200:
					var j := ((y + dir.y) * w + x + dir.x) * 4
					r += src[j]
					g += src[j + 1]
					b += src[j + 2]
					n += 1
			if n == 0:
				continue
			var i := (y * w + x) * 4
			if color != null:
				var c := PixelColor.hex(color)
				d[i] = round_to_byte(c.x)
				d[i + 1] = round_to_byte(c.y)
				d[i + 2] = round_to_byte(c.z)
			else:
				d[i] = round_to_byte((r / n) * strength + 6.0)
				d[i + 1] = round_to_byte((g / n) * strength + 5.0)
				d[i + 2] = round_to_byte((b / n) * strength + 12.0)
			d[i + 3] = 255


func _a(src: PackedByteArray, x: int, y: int) -> int:
	return src[(y * w + x) * 4 + 3] if in_bounds(x, y) else 0


## Als Godot-Bild (RGBA8, nicht vormultipliziert – wie `putImageData`).
func to_image() -> Image:
	return Image.create_from_data(w, h, false, Image.FORMAT_RGBA8, d)
