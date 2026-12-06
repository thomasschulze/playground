class_name Minimap
extends Control
## Übersichtskarte (src/ui/minimap.js): erkundete Felder, Treppen, Gegner in Sicht, NPCs, Beute und der Spieler – ein Pixel je Feld,
## ganzzahlig hochskaliert. Das Kachelbild wird nur neu gebaut, wenn sich die Zahl erkundeter Felder ändert.

const TileTable = preload("res://scripts/data/tiles.gd")
const COL_FLOOR := Color("#4a4e5a")
const COL_WALL := Color("#1c1f28")
const COL_WATER := Color("#24465e")
const COL_GRASS := Color("#3d5a34")
const COL_DOOR := Color("#a07a3a")
const COL_STAIRS := Color("#e8c050")
const COL_TECH := Color("#3a5a6a")
const SIZE := Vector2(150, 104)

var _level: Level
var _player: Actor
var _image: Image
var _texture: ImageTexture
var _known := -1
var _level_id := ""


func _init() -> void:
	custom_minimum_size = SIZE
	mouse_filter = Control.MOUSE_FILTER_IGNORE


## Zeigt `level` mit dem Spieler; zeichnet bei Bedarf neu.
func show_level(level: Level, player: Actor) -> void:
	_level = level
	_player = player
	_rebuild_if_needed()
	queue_redraw()


static func tile_color(tile: int) -> Color:
	var t: Dictionary = TileTable.T
	if tile == t["GRAS"] or tile == t["ERDE"]:
		return COL_GRASS
	if tile == t["WASSER"]:
		return COL_WATER
	if tile == t["TUER"]:
		return COL_DOOR
	if tile == t["TREPPE_AB"] or tile == t["TREPPE_AUF"] or tile == t["AUSGANG"]:
		return COL_STAIRS
	if tile == t["TECHBODEN"] or tile == t["FLIESEN"] or tile == t["GITTERROST"]:
		return COL_TECH
	return COL_FLOOR if TileTable.TILE_DEFS[tile]["walk"] else COL_WALL


func _rebuild_if_needed() -> void:
	var L := _level
	var count := 0
	for v in L.explored:
		if v != 0:
			count += 1
	if _level_id != L.id or _image == null or _image.get_width() != L.w:
		_level_id = L.id
		_image = Image.create(L.w, L.h, false, Image.FORMAT_RGBA8)
		_known = -1
	if count == _known:
		return
	_known = count
	for y in L.h:
		for x in L.w:
			var i := y * L.w + x
			if L.explored[i] == 0:
				_image.set_pixel(x, y, Color(0, 0, 0, 0))
			else:
				var c := tile_color(L.tiles[i])
				c.a = 1.0 if L.visible[i] != 0 else 200.0 / 255.0
				_image.set_pixel(x, y, c)
	if _texture == null or _texture.get_size() != Vector2(L.w, L.h):
		_texture = ImageTexture.create_from_image(_image)
	else:
		_texture.update(_image)


func _draw() -> void:
	if _level == null or _texture == null:
		return
	var L := _level
	draw_rect(Rect2(Vector2.ZERO, SIZE), Color(6.0 / 255.0, 8.0 / 255.0, 12.0 / 255.0, 0.85))
	var s := maxi(1, floori(minf(SIZE.x / L.w, SIZE.y / L.h)))
	var origin := Vector2(floorf((SIZE.x - L.w * s) / 2.0), floorf((SIZE.y - L.h * s) / 2.0))
	draw_texture_rect(_texture, Rect2(origin, Vector2(L.w * s, L.h * s)), false)
	for a in L.actors:
		if a.kind == "player":
			continue
		var i := a.y * L.w + a.x
		if a.kind == "npc" and L.explored[i] != 0:
			_dot(origin, s, a.x, a.y, Color("#6ae0a8"), s + 1)
		elif a.kind == "enemy" and a.alive and L.visible[i] != 0:
			_dot(origin, s, a.x, a.y, Color("#ff5a4a"), s + 1)
	for g in L.items:
		if L.visible[g["y"] * L.w + g["x"]] != 0:
			_dot(origin, s, g["x"], g["y"], Color("#ffd24a"), s)
	_dot(origin, s, _player.x, _player.y, Color.WHITE, s + 2)


func _dot(origin: Vector2, s: int, x: int, y: int, color: Color, size: int) -> void:
	draw_rect(Rect2(origin + Vector2(x * s - (size - s) / 2.0, y * s - (size - s) / 2.0), Vector2(size, size)), color)
