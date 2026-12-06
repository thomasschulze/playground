class_name PixelMask
extends RefCounted
## Boolesche Maske für Formen (Mask in src/render/pixel.js).

var w: int
var h: int
var d: PackedByteArray


func _init(p_w: int, p_h: int) -> void:
	w = p_w
	h = p_h
	d = PackedByteArray()
	d.resize(p_w * p_h)


func get_at(x: int, y: int) -> bool:
	return x >= 0 and y >= 0 and x < w and y < h and d[y * w + x] == 1


func put(x: int, y: int) -> void:
	if x >= 0 and y >= 0 and x < w and y < h:
		d[y * w + x] = 1


static func rect(mw: int, mh: int, x: int, y: int, rw: int, rh: int) -> PixelMask:
	var m := PixelMask.new(mw, mh)
	for j in range(y, y + rh):
		for i in range(x, x + rw):
			m.put(i, j)
	return m


static func ellipse(mw: int, mh: int, cx: float, cy: float, rx: float, ry: float) -> PixelMask:
	var m := PixelMask.new(mw, mh)
	for y in range(floori(cy - ry - 1.0), ceili(cy + ry + 1.0) + 1):
		for x in range(floori(cx - rx - 1.0), ceili(cx + rx + 1.0) + 1):
			var dx := (x + 0.5 - cx) / rx
			var dy := (y + 0.5 - cy) / ry
			if dx * dx + dy * dy <= 1.0:
				m.put(x, y)
	return m


## Gefülltes Polygon; `pts` ist ein Array aus [x, y]-Paaren in Pixelkoordinaten (Doubles, kein Vector2).
static func poly(mw: int, mh: int, pts: Array) -> PixelMask:
	var m := PixelMask.new(mw, mh)
	var min_y := INF
	var max_y := -INF
	for p: Array in pts:
		min_y = minf(min_y, p[1])
		max_y = maxf(max_y, p[1])
	for y in range(floori(min_y), ceili(max_y) + 1):
		var xs: Array[float] = []
		var yy := y + 0.5
		for i in pts.size():
			var a: Array = pts[i]
			var b: Array = pts[(i + 1) % pts.size()]
			if (a[1] <= yy and b[1] > yy) or (b[1] <= yy and a[1] > yy):
				xs.append(a[0] + ((yy - a[1]) / (b[1] - a[1])) * (b[0] - a[0]))
		xs.sort()
		var k := 0
		while k + 1 < xs.size():
			for x in range(floori(xs[k] + 0.5), floori(xs[k + 1] + 0.5)):  # Math.round
				m.put(x, y)
			k += 2
	return m


func subtract(o: PixelMask) -> PixelMask:
	var m := PixelMask.new(w, h)
	for i in m.d.size():
		m.d[i] = d[i] & (~o.d[i]) & 1
	return m
