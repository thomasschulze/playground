class_name TerrainBaker
extends RefCounted
## Backt ein Level einmalig in ein Image (Renderer.bakeLevel in JS): Wände, Böden, Bodenübergänge (blendGround),
## Ambient Occlusion, Grasüberwuchs. Die großflächige Farbvariation (softVariation) steckt als Noise-Textur im Shader
## `terrain.gdshader`. Dauerhafte Spuren (Blut, Schrott) werden mit `stamp()` nachträglich hineingeblittet.

const TileTable = preload("res://scripts/data/tiles.gd")

const S := Const.TILE
const BACKGROUND := Color(5.0 / 255.0, 6.0 / 255.0, 10.0 / 255.0, 1.0)
## Bodenpriorität für Übergänge (höhere Priorität frisst sich in niedrigere).
const GROUND_PRIO := {1: 1, 2: 1, 4: 2, 3: 3}
const GRASS_COLORS: Array[Color] = [Color("#3a6a2e"), Color("#4f8a3a"), Color("#6aa84a")]

var _atlas: ArtAtlas
var _tiles_img: Image
var _floor_cache := {}  # Rect2i → Image (32×32)
var _dark_cache := {}  # "w,h,a" → Image
var _ao_top: Image
var _ao_left: Image
var _ao_right: Image
var _ao_bottom: Image


func _init(atlas: ArtAtlas) -> void:
	_atlas = atlas
	_tiles_img = atlas.image("tiles")
	_ao_top = _gradient(S, 12, Vector2i(0, 1), 0.62)
	_ao_bottom = _gradient(S, 5, Vector2i(0, -1), 0.35)
	_ao_left = _gradient(7, S, Vector2i(1, 0), 0.4)
	_ao_right = _gradient(7, S, Vector2i(-1, 0), 0.4)


## Bäckt das ganze Level. Liefert ein RGBA8-Image (w·32 × h·32).
func bake(level: Level) -> Image:
	var img := Image.create(level.w * S, level.h * S, false, Image.FORMAT_RGBA8)
	img.fill(BACKGROUND)
	for ty in level.h:
		for tx in level.w:
			_bake_tile(img, level, tx, ty)
	return img


func _wall(level: Level, tx: int, ty: int) -> bool:
	return not level.in_bounds(tx, ty) or level.is_wall(tx, ty)


func _bake_tile(img: Image, level: Level, tx: int, ty: int) -> void:
	var i := ty * level.w + tx
	var t: int = level.tiles[i]
	var v: int = level.variant[i]
	var px := tx * S
	var py := ty * S
	if TileInfo.wall(t):
		if t == TileTable.T["VOID"]:
			return
		var south := _wall(level, tx, ty + 1)
		var rect := _atlas.top_rect(t, v) if south else _atlas.front_rect(t, v)
		img.blit_rect(_tiles_img, rect, Vector2i(px, py))
		if south:
			if not _wall(level, tx - 1, ty):
				_shade(img, Rect2i(px, py, 2, S), 0.28)
			if not _wall(level, tx + 1, ty):
				_shade(img, Rect2i(px + S - 2, py, 2, S), 0.28)
		else:
			if not _wall(level, tx - 1, ty):
				_shade(img, Rect2i(px, py + 4, 1, S - 4), 0.3)
			if not _wall(level, tx + 1, ty):
				_shade(img, Rect2i(px + S - 1, py + 4, 1, S - 4), 0.3)
		return
	img.blit_rect(_tiles_img, _atlas.floor_rect(t, v), Vector2i(px, py))
	_blend_ground(img, level, tx, ty, t)
	# Ambient Occlusion an Wänden
	if _wall(level, tx, ty - 1):
		img.blend_rect(_ao_top, Rect2i(0, 0, S, 12), Vector2i(px, py))
	if _wall(level, tx - 1, ty):
		img.blend_rect(_ao_left, Rect2i(0, 0, 7, S), Vector2i(px, py))
	if _wall(level, tx + 1, ty):
		img.blend_rect(_ao_right, Rect2i(0, 0, 7, S), Vector2i(px + S - 7, py))
	if _wall(level, tx, ty + 1):
		img.blend_rect(_ao_bottom, Rect2i(0, 0, S, 5), Vector2i(px, py + S - 5))
	_grass_fringe(img, level, tx, ty, t)


## Überwuchs an Rändern zu Gras.
func _grass_fringe(img: Image, level: Level, tx: int, ty: int, t: int) -> void:
	var T_ := TileTable.T
	if t == T_["GRAS"] or t == T_["TREPPE_AB"] or t == T_["TREPPE_AUF"]:
		return
	var px := tx * S
	var py := ty * S
	for d in Const.DIRS4:
		if level.tile_at(tx + d.x, ty + d.y) != T_["GRAS"]:
			continue
		for k in 4:
			var r := Rng.hash2(tx * 7 + k, ty * 13 + d.x, 77)
			var r2 := Rng.hash2(tx + k, ty * 3 + d.y, 78)
			var bx: float = r * S if d.x == 0 else (S - 1 - r * 5 if d.x > 0 else r * 5)
			var by: float = r2 * S if d.y == 0 else (S - 1 - r2 * 5 if d.y > 0 else r2 * 5)
			img.fill_rect(Rect2i(px + int(floor(bx)), py + int(floor(by)) - 1, 1, 2 + (k % 2)), GRASS_COLORS[k % 3])


## Weiche Übergänge zwischen natürlichen Bodentypen mit organischer Kante.
func _blend_ground(img: Image, level: Level, tx: int, ty: int, t: int) -> void:
	if not GROUND_PRIO.has(t):
		return
	for d in Const.DIRS4:
		var n := level.tile_at(tx + d.x, ty + d.y)
		if not GROUND_PRIO.has(n) or n == t:
			continue
		if not (GROUND_PRIO[n] > GROUND_PRIO[t] or (GROUND_PRIO[n] == GROUND_PRIO[t] and n > t)):
			continue
		# Die Schwelle hängt nur von der Position entlang der Kante ab (32 statt 1024 Noise-Aufrufe).
		var thr := PackedFloat32Array()
		thr.resize(S)
		for k in S:
			var along: float = (ty * S + k) if d.x != 0 else (tx * S + k)
			thr[k] = 3.0 + ValueNoise.vnoise(along, 7 + (d.x + 2) * 3, 9, 21) * 9.0 + ValueNoise.vnoise(along, 3, 3, 22) * 3.0
		# Maske: Streifen der Breite ceil(thr) ab der Kante (statt 1024 Einzelpixel).
		var mask := Image.create(S, S, false, Image.FORMAT_RGBA8)
		for k in S:
			var span := mini(S, ceili(thr[k]))
			if span <= 0:
				continue
			var r: Rect2i
			if d.x > 0:
				r = Rect2i(S - span, k, span, 1)
			elif d.x < 0:
				r = Rect2i(0, k, span, 1)
			elif d.y > 0:
				r = Rect2i(k, S - span, 1, span)
			else:
				r = Rect2i(k, 0, 1, span)
			mask.fill_rect(r, Color.WHITE)
		var src := _floor_image(_atlas.floor_rect(n, level.variant[(ty + d.y) * level.w + tx + d.x]))
		img.blit_rect_mask(src, mask, Rect2i(0, 0, S, S), Vector2i(tx * S, ty * S))


func _floor_image(r: Rect2i) -> Image:
	if not _floor_cache.has(r):
		_floor_cache[r] = _tiles_img.get_region(r)
	return _floor_cache[r]


## Halbtransparente Schwärzung eines Rechtecks.
func _shade(img: Image, r: Rect2i, alpha: float) -> void:
	var key := "%d,%d,%.2f" % [r.size.x, r.size.y, alpha]
	if not _dark_cache.has(key):
		var d := Image.create(r.size.x, r.size.y, false, Image.FORMAT_RGBA8)
		d.fill(Color(0, 0, 0, alpha))
		_dark_cache[key] = d
	img.blend_rect(_dark_cache[key], Rect2i(Vector2i.ZERO, r.size), r.position)


## Linearer Verlauf (Farbe 6/8/16) mit Alpha `a0` am Rand, 0 am Gegenrand; `dir` zeigt vom Rand weg.
static func _gradient(w: int, h: int, dir: Vector2i, a0: float) -> Image:
	var d := Image.create(w, h, false, Image.FORMAT_RGBA8)
	var len_px := h if dir.y != 0 else w
	for y in h:
		for x in w:
			var pos: float
			if dir.y > 0:
				pos = y
			elif dir.y < 0:
				pos = h - 1 - y
			elif dir.x > 0:
				pos = x
			else:
				pos = w - 1 - x
			var a := a0 * (1.0 - (pos + 0.5) / len_px)
			d.set_pixel(x, y, Color(6.0 / 255.0, 8.0 / 255.0, 16.0 / 255.0, a))
	return d


## Weiche Hell/Dunkel-Variation über die ganze Karte (R8, w·2 × h·2); der Shader legt sie als Soft-Light über das Gelände.
## Rechnet exakt wie `vnoise`, hasht aber jeden Gitterpunkt nur einmal (statt vier Mal je Pixel).
static func variation_texture(level: Level) -> ImageTexture:
	var w := level.w * 2
	var h := level.h * 2
	var a := _lattice(w, h, 9.0, level.seed_value & 255)
	var b := _lattice(w, h, 4.0, (level.seed_value >> 3) & 255)
	var data := PackedByteArray()
	data.resize(w * h)
	for y in h:
		for x in w:
			var n := _lattice_sample(a, x, y, 9.0) * 0.65 + _lattice_sample(b, x, y, 4.0) * 0.35
			data[y * w + x] = int(clampf(128.0 + (n - 0.5) * 300.0, 0.0, 255.0))
	return ImageTexture.create_from_image(Image.create_from_data(w, h, false, Image.FORMAT_R8, data))


## Gitterwerte (hash2) für Noise der Skala `scale` über w×h Pixel: Array {cols, values}.
static func _lattice(w: int, h: int, scale: float, seed_value: float) -> Dictionary:
	var cols := int(floor((w - 1) / scale)) + 2
	var rows := int(floor((h - 1) / scale)) + 2
	var values := PackedFloat32Array()
	values.resize(cols * rows)
	for gy in rows:
		for gx in cols:
			values[gy * cols + gx] = Rng.hash2(gx, gy, seed_value)
	return {"cols": cols, "values": values}


static func _lattice_sample(lat: Dictionary, x: int, y: int, scale: float) -> float:
	var fx := x / scale
	var fy := y / scale
	var x0 := floorf(fx)
	var y0 := floorf(fy)
	var tx := ValueNoise._smooth(fx - x0)
	var ty := ValueNoise._smooth(fy - y0)
	var cols: int = lat["cols"]
	var v: PackedFloat32Array = lat["values"]
	var i := int(y0) * cols + int(x0)
	var p := v[i]
	var q := v[i + 1]
	var r := v[i + cols]
	var s := v[i + cols + 1]
	return (p + (q - p) * tx) * (1.0 - ty) + (r + (s - r) * tx) * ty


## Dauerhafte Spuren (Blut, Schrott) in die gebackene Ebene stempeln. `kind`: "blood" | "robot".
static func stamp(img: Image, kind: String, tx: int, ty: int, rng: RandomNumberGenerator) -> void:
	var buf := Image.create(S, S, false, Image.FORMAT_RGBA8)
	var robot := kind == "robot"
	var cols: Array = [[Color("#10121a"), 200], [Color("#2a2e3a"), 230]] if robot else [[Color("#4a0c10"), 210], [Color("#7a1418"), 220]]
	for i in 70:
		var a := rng.randf() * 6.28
		var r := rng.randf() * rng.randf() * 11.0
		_put(buf, 16 + cos(a) * r, 16 + sin(a) * r * 0.6, cols[i % 2][0], cols[i % 2][1])
	if robot:
		var scrap := [Color("#8a94a4"), Color("#5a6272"), Color("#b4602a"), Color("#3a4252")]
		for i in 7:
			var sx := 16 + (rng.randf() - 0.5) * 20
			var sy := 16 + (rng.randf() - 0.5) * 10
			for yy in 1 + ((i + 1) % 2):
				for xx in 1 + (i % 3):
					_put(buf, sx + xx, sy + yy, scrap[i % 4], 255)
			_put(buf, sx + 1, sy - 1, Color("#d8dce6"), 255)
	else:
		for i in 12:
			_put(buf, 16 + (rng.randf() - 0.5) * 22, 16 + (rng.randf() - 0.5) * 12, Color("#a02020"), 200)
	img.blend_rect(buf, Rect2i(0, 0, S, S), Vector2i(tx * S + 16 - 16, ty * S + 20 - 16))


static func _put(buf: Image, x: float, y: float, c: Color, alpha: int) -> void:
	var ix := int(floor(x))
	var iy := int(floor(y))
	if ix < 0 or iy < 0 or ix >= S or iy >= S:
		return
	c.a = alpha / 255.0
	buf.set_pixel(ix, iy, c)
