class_name Camera
extends RefCounted
## Blickfeld über der Welt (Port von ui/game/Camera.js). Rechnet in Welt-PIXELN (Tile * TILE) und wandelt zwischen
## Bildschirm- und Tile-Koordinaten um. Die Zeichenhöhe fliegender Einheiten (`GfxMath.altitude_px`) kennt nur die Grafik.

var world_w: float
var world_h: float
## Größe des Blickfelds in Bildschirmpixeln
var w: float
var h: float
## linke obere Ecke in Weltpixeln (Gleitkomma; gezeichnet wird auf ganze Pixel gerundet)
var x: float = 0.0
var y: float = 0.0


## `map_w`/`map_h` in Tiles, `view_w`/`view_h` in Bildschirmpixeln.
func _init(map_w: int, map_h: int, view_w: int, view_h: int) -> void:
	world_w = float(map_w * Const.TILE)
	world_h = float(map_h * Const.TILE)
	w = float(view_w)
	h = float(view_h)


## Kamera-Rechteck in Weltpixeln (für Weltansicht und Minimap).
func view_pixels() -> Rect2i:
	return Rect2i(GfxMath.js_round(x), GfxMath.js_round(y), int(w), int(h))


## Dasselbe Rechteck in Tiles (Klang-Director, Sim-Abfragen).
func view_tiles() -> Rect2:
	return Rect2(x / Const.TILE, y / Const.TILE, w / Const.TILE, h / Const.TILE)


func scroll_by(dx: float, dy: float) -> void:
	x += dx
	y += dy
	_clamp()


## Zentriert auf einen (Gleitkomma-)Tile-Punkt.
func center_on_tile(tx: float, ty: float) -> void:
	x = tx * Const.TILE - w / 2.0
	y = ty * Const.TILE - h / 2.0
	_clamp()


## Bildschirmpunkt im Blickfeld → Tile-Koordinaten.
func screen_to_tile(sx: float, sy: float) -> Vector2:
	return Vector2((sx + GfxMath.js_round(x)) / Const.TILE, (sy + GfxMath.js_round(y)) / Const.TILE)


## Tile-Koordinaten → Bildschirmpunkt (ohne Höhe).
func tile_to_screen(tx: float, ty: float) -> Vector2:
	return Vector2(tx * Const.TILE - GfxMath.js_round(x), ty * Const.TILE - GfxMath.js_round(y))


## Liegt ein Bildschirmpunkt im Blickfeld?
func contains_screen(sx: float, sy: float) -> bool:
	return sx >= 0.0 and sy >= 0.0 and sx < w and sy < h


func _clamp() -> void:
	x = maxf(0.0, minf(world_w - w, x))
	y = maxf(0.0, minf(world_h - h, y))
