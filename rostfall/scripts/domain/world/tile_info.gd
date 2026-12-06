class_name TileInfo
extends RefCounted
## Schnelle Nachschlagetabellen für Geländetypen (aus data/tiles.gd). Kachel-ID außerhalb 0..22 verhält sich wie VOID.

const Table = preload("res://scripts/data/tiles.gd")

static var _walk := PackedByteArray()
static var _opaque := PackedByteArray()
static var _wall := PackedByteArray()


static func _ensure() -> void:
	if _walk.size() > 0:
		return
	var n := Table.TILE_DEFS.size()
	_walk.resize(n)
	_opaque.resize(n)
	_wall.resize(n)
	for id in Table.TILE_DEFS:
		var d: Dictionary = Table.TILE_DEFS[id]
		_walk[id] = 1 if d["walk"] else 0
		_opaque[id] = 1 if d["opaque"] else 0
		_wall[id] = 1 if d.get("wall", false) else 0


static func walk(t: int) -> bool:
	_ensure()
	return t >= 0 and t < _walk.size() and _walk[t] == 1


static func opaque(t: int) -> bool:
	_ensure()
	return t < 0 or t >= _opaque.size() or _opaque[t] == 1


static func wall(t: int) -> bool:
	_ensure()
	return t < 0 or t >= _wall.size() or _wall[t] == 1


static func def(t: int) -> Dictionary:
	return Table.TILE_DEFS[t if Table.TILE_DEFS.has(t) else 0]
