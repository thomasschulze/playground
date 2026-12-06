class_name GoldenLevel
extends RefCounted
## Minimales Level-Duck-Typing-Objekt aus einem Level-Golden-Dump – nur für die Raster-Tests (Phase 2), bevor es die echte
## Level-Klasse gibt. Entspricht isWalkable/isOpaque/actorAt aus src/world/level.js.

const TileTable = preload("res://scripts/data/tiles.gd")

var w: int
var h: int
var tiles: Array[int] = []
var blocking := {}  # idx → true (Props mit blocks)
var opaque_props := {}
var actors := {}  # idx → true (lebende Akteure)


func _init(dump: Dictionary) -> void:
	w = int(dump["w"])
	h = int(dump["h"])
	tiles = Golden.ints(dump["tiles"])
	for p in dump["props"]:
		if p.get("dead", false):
			continue
		var def: Dictionary = TileTable.PROP_DEFS[p["type"]]
		var idx := int(p["y"]) * w + int(p["x"])
		if def["blocks"]:
			blocking[idx] = true
		if def["opaque"]:
			opaque_props[idx] = true
	for a in dump["actors"]:
		if float(a["hp"]) > 0.0:
			actors[int(a["y"]) * w + int(a["x"])] = true


func in_bounds(x: int, y: int) -> bool:
	return x >= 0 and y >= 0 and x < w and y < h


func _def_at(x: int, y: int) -> Dictionary:
	return TileTable.TILE_DEFS[tiles[y * w + x] if in_bounds(x, y) else 0]


func is_walkable(x: int, y: int) -> bool:
	return in_bounds(x, y) and _def_at(x, y)["walk"] and not blocking.has(y * w + x)


func is_opaque(x: int, y: int) -> bool:
	if not in_bounds(x, y):
		return true
	if _def_at(x, y)["opaque"]:
		return true
	return opaque_props.has(y * w + x)


func actor_at(x: int, y: int) -> bool:
	return actors.has(y * w + x)
