class_name GameMap
extends RefCounted
## Kartenraster: Gelände, Ressourcen und Belegung. Öffentliche Read-Model-Felder siehe CONTRACT.md:
## w, h, biome, seed, terrain, resource, resource_version, initial_resource, springs, decor, zones.
## Laufzeit-Raster: unit_at (Id der Bodeneinheit, die das Feld reserviert), building_at (Gebäude-Id).

var w: int
var h: int
var biome: String
var seed_value: int
var terrain := PackedByteArray()
var resource := PackedInt32Array()
var initial_resource := PackedInt32Array()
var resource_version := 0
## Kristallquellen als Tile-Koordinaten.
var springs: Array[Vector2i] = []
## Rein visuelle Doodads: `{kind, x, y, variant}`.
var decor: Array[Dictionary] = []
## Startzonen in Missionsreihenfolge (Spieler zuerst): `{x:int, y:int, radius:float}`.
var zones: Array[Dictionary] = []
var unit_at := PackedInt32Array()
var building_at := PackedInt32Array()
## Betretbar-Flag je Gebäudefeld (Reparaturplattformen).
var walkable_building := PackedByteArray()

## Geschwindigkeitsfaktor je Bewegungsklasse und Geländetyp (0 = unpassierbar).
static var _speed: Dictionary = _build_speed()
static var _buildable: PackedByteArray = _build_flags("buildable")
static var _holds_resource: PackedByteArray = _build_flags("resource")
static var _beast: PackedByteArray = _build_flags("beast")


func _init(width: int, height: int, biome_key: String, seed_val: int) -> void:
	w = width
	h = height
	biome = biome_key
	seed_value = seed_val
	var n := w * h
	terrain.resize(n)
	resource.resize(n)
	initial_resource.resize(n)
	unit_at.resize(n)
	building_at.resize(n)
	walkable_building.resize(n)


static func _build_speed() -> Dictionary:
	var table := {}
	for mc: String in ["foot", "wheel", "track"]:
		var arr := PackedFloat64Array()
		for info: Dictionary in TerrainDefs.TERRAIN_INFO:
			arr.append(float((info["speed"] as Dictionary).get(mc, 0.0)))
		table[mc] = arr
	return table


static func _build_flags(key: String) -> PackedByteArray:
	var arr := PackedByteArray()
	for info: Dictionary in TerrainDefs.TERRAIN_INFO:
		arr.append(1 if info[key] else 0)
	return arr


func idx(x: int, y: int) -> int:
	return y * w + x


func in_bounds(x: int, y: int) -> bool:
	return x >= 0 and y >= 0 and x < w and y < h


## Geschwindigkeitsfaktor von Feld i für eine Bewegungsklasse (0 = unpassierbar); berücksichtigt
## Gelände und Gebäude, aber keine Einheiten. Klassen: foot|wheel|track|beast|air.
func speed_at(i: int, move_class: StringName) -> float:
	if move_class == EntityClass.MOVE_AIR:
		return 1.0
	if building_at[i] != 0 and walkable_building[i] == 0:
		return 0.0
	if move_class == EntityClass.MOVE_BEAST:
		return 1.0 if (_beast[terrain[i]] == 1 and building_at[i] == 0) else 0.0
	return (_speed[move_class] as PackedFloat64Array)[terrain[i]] if _speed.has(move_class) else 0.0


## Nur Gelände (ohne Gebäude), für statische Zusammenhangsprüfung.
func terrain_speed(i: int, move_class: StringName) -> float:
	if move_class == EntityClass.MOVE_AIR:
		return 1.0
	if move_class == EntityClass.MOVE_BEAST:
		return 1.0 if _beast[terrain[i]] == 1 else 0.0
	return (_speed[move_class] as PackedFloat64Array)[terrain[i]] if _speed.has(move_class) else 0.0


func is_passable(i: int, move_class: StringName) -> bool:
	return speed_at(i, move_class) > 0.0


func is_buildable_terrain(i: int) -> bool:
	return _buildable[terrain[i]] == 1 and resource[i] == 0


func can_hold_resource(i: int) -> bool:
	return _holds_resource[terrain[i]] == 1


func is_beast_terrain(i: int) -> bool:
	return _beast[terrain[i]] == 1


## Gleitkomma-Koordinate auf gültigen Feldindex klemmen.
func tile_index_at(x: float, y: float) -> int:
	var tx := clampi(floori(x), 0, w - 1)
	var ty := clampi(floori(y), 0, h - 1)
	return ty * w + tx


## Mitte von Feld i in Tile-Koordinaten.
func tile_center(i: int) -> Vector2:
	return Vector2(float(i % w) + 0.5, float(i / w) + 0.5)


## Ob ein w×h-Fußabdruck mit Ecke oben links (tx,ty) auf freiem, bebaubarem Gelände liegt.
## `allow_unit`: Callable(unit_id) -> bool für Einheiten, die nicht blockieren; `explored`: Nebelraster.
func footprint_free(tx: int, ty: int, fw: int, fh: int, allow_unit: Callable = Callable(), explored: PackedByteArray = PackedByteArray()) -> bool:
	var check_fog := explored.size() > 0
	for y in range(ty, ty + fh):
		for x in range(tx, tx + fw):
			if not in_bounds(x, y):
				return false
			var i := y * w + x
			if not is_buildable_terrain(i) or building_at[i] != 0:
				return false
			var occ := unit_at[i]
			if occ != 0 and not (allow_unit.is_valid() and allow_unit.call(occ)):
				return false
			if check_fog and explored[i] == 0:
				return false
	return true


## Ressourcenschicht wurde verändert.
func touch_resources() -> void:
	resource_version += 1


func is_rock(i: int) -> bool:
	return terrain[i] == TerrainDefs.ROCK
