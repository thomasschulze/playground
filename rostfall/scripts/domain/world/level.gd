class_name Level
extends RefCounted
## Eine Karte inkl. Gelände, Props, Akteuren, Bodenobjekten und Lichtern (src/world/level.js). Keine Darstellung, kein Node.
## Props sind Dictionaries {id, type, x, y, ...}; Lichter {x, y, r, color, intensity, flicker, ...}; stairs: "x,y" → {to, label, ...}.

const Table = preload("res://scripts/data/tiles.gd")

var id: String
var name: String
var biome: String
var w: int
var h: int
var depth: int
var seed_value: int
var tiles := PackedByteArray()
var variant := PackedByteArray()
var explored := PackedByteArray()
var visible := PackedByteArray()
var props: Array[Dictionary] = []
var actors: Array[Actor] = []
var items: Array[Dictionary] = []  # Bodenobjekte {x, y, item}
var lights: Array[Dictionary] = []
var spawn := Vector2i(1, 1)
var stairs := {}
var zones: Array[Dictionary] = []  # {x, y, w, h, name}
var next_id := 1
var meta := {}
var area_level := 1
var floor_name := ""

## Index (y * w + x) → Props auf diesem Feld in Einfügereihenfolge. Hält propAt/isOpaque schnell (JS iteriert über alle Props).
var _prop_index := {}


func _init(p_id: String, p_name: String, p_biome: String, p_w: int, p_h: int, p_depth: int = 0, p_seed: int = 1) -> void:
	id = p_id
	name = p_name
	biome = p_biome
	w = p_w
	h = p_h
	depth = p_depth
	seed_value = p_seed
	tiles.resize(w * h)
	variant.resize(w * h)
	explored.resize(w * h)
	visible.resize(w * h)
	for i in w * h:
		variant[i] = int(floor(Rng.hash2(float(i % w), float(i / w), float(seed_value)) * 256.0))


func in_bounds(x: int, y: int) -> bool:
	return x >= 0 and y >= 0 and x < w and y < h


func is_visible_at(x: int, y: int) -> bool:
	return in_bounds(x, y) and visible[y * w + x] != 0


func is_explored_at(x: int, y: int) -> bool:
	return in_bounds(x, y) and explored[y * w + x] != 0


func idx(x: int, y: int) -> int:
	return y * w + x


func tile_at(x: int, y: int) -> int:
	return tiles[y * w + x] if in_bounds(x, y) else 0


func set_tile(x: int, y: int, t: int) -> void:
	if in_bounds(x, y):
		tiles[y * w + x] = t


func def_at(x: int, y: int) -> Dictionary:
	return TileInfo.def(tile_at(x, y))


func tile_walks(x: int, y: int) -> bool:
	return TileInfo.walk(tile_at(x, y))


func is_wall(x: int, y: int) -> bool:
	return TileInfo.wall(tile_at(x, y))


## Erstes lebendiges, blockierendes Prop auf dem Feld (oder null).
func prop_at(x: int, y: int) -> Variant:
	var list: Variant = _prop_index.get(y * w + x)
	if list == null:
		return null
	for p in list:
		if not p.get("dead", false) and Table.PROP_DEFS[p["type"]]["blocks"]:
			return p
	return null


func props_at(x: int, y: int) -> Array[Dictionary]:
	var out: Array[Dictionary] = []
	var list: Variant = _prop_index.get(y * w + x)
	if list != null:
		for p in list:
			if not p.get("dead", false):
				out.append(p)
	return out


func actor_at(x: int, y: int) -> Actor:
	for a in actors:
		if a.x == x and a.y == y and a.hp > 0:
			return a
	return null


func items_at(x: int, y: int) -> Array[Dictionary]:
	var out: Array[Dictionary] = []
	for it in items:
		if it["x"] == x and it["y"] == y:
			out.append(it)
	return out


## Terrain + Props, ohne Akteure.
func is_walkable(x: int, y: int) -> bool:
	return in_bounds(x, y) and TileInfo.walk(tiles[y * w + x]) and prop_at(x, y) == null


func is_opaque(x: int, y: int) -> bool:
	if not in_bounds(x, y):
		return true
	var i := y * w + x
	if TileInfo.opaque(tiles[i]):
		return true
	var list: Variant = _prop_index.get(i)
	if list != null:
		for p in list:
			if not p.get("dead", false) and Table.PROP_DEFS[p["type"]]["opaque"]:
				return true
	return false


func is_free(x: int, y: int) -> bool:
	return is_walkable(x, y) and actor_at(x, y) == null


func add_prop(type: String, x: int, y: int, data: Dictionary = {}) -> Dictionary:
	var p := {"id": next_id, "type": type, "x": x, "y": y}
	next_id += 1
	p.merge(data, true)
	props.append(p)
	_index_prop(p)
	return p


## Markiert ein Prop als zerstört (Index bleibt gültig, weil alle Abfragen `dead` prüfen).
func kill_prop(p: Dictionary) -> void:
	p["dead"] = true


## Entfernt zerstörte Props endgültig und baut den Index neu auf.
func purge_dead_props() -> void:
	var keep: Array[Dictionary] = []
	for p in props:
		if not p.get("dead", false):
			keep.append(p)
	props = keep
	rebuild_prop_index()


func rebuild_prop_index() -> void:
	_prop_index.clear()
	for p in props:
		_index_prop(p)


func _index_prop(p: Dictionary) -> void:
	var key: int = int(p["y"]) * w + int(p["x"])
	if not _prop_index.has(key):
		_prop_index[key] = []
	_prop_index[key].append(p)


func add_light(x: int, y: int, r: float, color: String, intensity: float = 1.0, flicker: float = 0.0, extra: Dictionary = {}) -> Dictionary:
	var l := {"x": x, "y": y, "r": r, "color": color, "intensity": intensity, "flicker": flicker}
	l.merge(extra, true)
	lights.append(l)
	return l


func add_actor(a: Actor) -> Actor:
	if a.id < 0:
		a.id = next_id
		next_id += 1
	actors.append(a)
	return a


func remove_actor(a: Actor) -> void:
	actors.erase(a)


## Treppe auf dem Feld ({to, label, requires?}) oder null. Schlüssel intern "x,y".
func stairs_at(x: int, y: int) -> Variant:
	return stairs.get("%d,%d" % [x, y])


func zone_at(x: int, y: int) -> Variant:
	for z in zones:
		if x >= z["x"] and y >= z["y"] and x < z["x"] + z["w"] and y < z["y"] + z["h"]:
			return z
	return null
