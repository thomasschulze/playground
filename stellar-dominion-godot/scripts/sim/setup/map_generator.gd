class_name MapGenerator
extends RefCounted
## Prozedurale, biom-abhängige Kartengenerierung mit garantierter Verbindung aller Startzonen
## für Kettenfahrzeuge (Port von MapGenerator.js, zeilennah).

## Geländeanteile je Biom (Anteil aller Felder).
const BIOME_SHAPE := {
	"desert": { "liquid": 0.03, "mountain": 0.08, "rock": 0.17, "forest": 0.0, "rough": 0.30, "scale": 15 },
	"ice": { "liquid": 0.09, "mountain": 0.08, "rock": 0.12, "forest": 0.08, "rough": 0.20, "scale": 13 },
	"jungle": { "liquid": 0.10, "mountain": 0.06, "rock": 0.10, "forest": 0.20, "rough": 0.10, "scale": 12 },
	"moon": { "liquid": 0.06, "mountain": 0.09, "rock": 0.18, "forest": 0.0, "rough": 0.20, "scale": 11 },
	"lava": { "liquid": 0.12, "mountain": 0.09, "rock": 0.18, "forest": 0.0, "rough": 0.12, "scale": 13 },
	"toxic": { "liquid": 0.10, "mountain": 0.07, "rock": 0.12, "forest": 0.13, "rough": 0.12, "scale": 12 },
	"ashen": { "liquid": 0.09, "mountain": 0.10, "rock": 0.18, "forest": 0.0, "rough": 0.15, "scale": 14 },
}

const DECOR_KINDS := {
	"desert": ["bones", "boulder", "wreck", "boulder"],
	"ice": ["boulder", "wreck", "boulder"],
	"jungle": ["ruin", "boulder", "boulder"],
	"moon": ["crater", "crater", "boulder", "wreck"],
	"lava": ["boulder", "crater", "boulder"],
	"toxic": ["bones", "ruin", "boulder"],
	"ashen": ["wreck", "ruin", "crater", "boulder"],
}

var _w: int
var _h: int
var _biome: String
var _seed: int
## `{x, y, radius?}` je Startzone
var _zone_specs: Array
var _extra_fields: int
var _field_richness: float
var _rng: Rng
var _noise: ValueNoise
var _noise2: ValueNoise
var _noise3: ValueNoise
var _map: GameMap
var fields: Array[Dictionary] = []


## `spec`: `{w, h, biome, seed, zones:[{x,y,radius?}], extraFields?, fieldRichness?}`
func _init(spec: Dictionary) -> void:
	_w = spec["w"]
	_h = spec["h"]
	_biome = spec["biome"]
	_seed = spec["seed"]
	_zone_specs = spec["zones"]
	_extra_fields = int(spec["extraFields"]) if spec.get("extraFields") != null else -1
	_field_richness = float(spec.get("fieldRichness", 1.0))
	_rng = Rng.new(Rng.mix_seed(_seed, 0x51ed))
	_noise = ValueNoise.new(_seed)
	_noise2 = ValueNoise.new(Rng.mix_seed(_seed, 77))
	_noise3 = ValueNoise.new(Rng.mix_seed(_seed, 991))


func generate() -> GameMap:
	_map = GameMap.new(_w, _h, _biome, _seed)
	for z: Dictionary in _zone_specs:
		_map.zones.append({ "x": int(z["x"]), "y": int(z["y"]), "radius": float(z.get("radius", 7.5)) })
	_shape_terrain()
	_flatten_zones()
	_ensure_connectivity()
	_place_crystal_fields()
	_place_decor()
	_map.initial_resource = _map.resource.duplicate()
	return _map


## Perzentil-Schwelle (aufsteigend sortierte Kopie).
static func percentile(values: PackedFloat64Array, p: float) -> float:
	var sorted := values.duplicate()
	sorted.sort()
	var i := maxi(0, mini(sorted.size() - 1, floori(p * float(sorted.size()))))
	return sorted[i]


func _shape_terrain() -> void:
	var w := _map.w
	var h := _map.h
	var shape: Dictionary = BIOME_SHAPE.get(_map.biome, BIOME_SHAPE["desert"])
	var info: Dictionary = BiomeDefs.BIOMES[_map.biome]
	var n := w * h
	var height := PackedFloat64Array()
	var moist := PackedFloat64Array()
	var dunes := PackedFloat64Array()
	height.resize(n)
	moist.resize(n)
	dunes.resize(n)
	var s := float(shape["scale"])
	for y in h:
		for x in w:
			var wx := x + (_noise3.fbm(x / 9.0, y / 9.0, 2) - 0.5) * 6.0
			var wy := y + (_noise3.fbm(x / 9.0 + 40.0, y / 9.0 + 40.0, 2) - 0.5) * 6.0
			var i := y * w + x
			height[i] = _noise.fbm(wx / s, wy / s, 5)
			moist[i] = _noise2.fbm(x / (s * 0.8), y / (s * 0.8), 4)
			dunes[i] = _noise2.fbm(x / 5.0 + 100.0, y / 7.0 + 100.0, 3)
	var t_liquid := percentile(height, shape["liquid"]) if info["liquid"] != null else -1.0
	var t_mountain := percentile(height, 1.0 - float(shape["mountain"]))
	var t_rock := percentile(height, 1.0 - float(shape["mountain"]) - float(shape["rock"]))
	var t_forest := percentile(moist, 1.0 - float(shape["forest"])) if (info["forest"] != null and float(shape["forest"]) > 0.0) else 2.0
	var t_rough := percentile(dunes, 1.0 - float(shape["rough"]))
	for i in n:
		var t := TerrainDefs.GROUND
		if height[i] < t_liquid:
			t = TerrainDefs.LIQUID
		elif height[i] >= t_mountain:
			t = TerrainDefs.MOUNTAIN
		elif height[i] >= t_rock:
			t = TerrainDefs.ROCK
		elif moist[i] >= t_forest and height[i] > t_liquid + 0.02:
			t = TerrainDefs.FOREST
		elif dunes[i] >= t_rough:
			t = TerrainDefs.ROUGH
		_map.terrain[i] = t
	_remove_speckles()


## Einzelne isolierte Berg-/Wasser-/Waldfelder entfernen.
func _remove_speckles() -> void:
	var w := _map.w
	var h := _map.h
	var copy := _map.terrain.duplicate()
	for y in range(1, h - 1):
		for x in range(1, w - 1):
			var i := y * w + x
			var t := copy[i]
			if t == TerrainDefs.GROUND:
				continue
			var same := 0
			for d in 4:
				if copy[i + Geometry.DIR_X[d] + Geometry.DIR_Y[d] * w] == t:
					same += 1
			if same == 0:
				_map.terrain[i] = TerrainDefs.ROCK if t == TerrainDefs.MOUNTAIN else TerrainDefs.GROUND


func _flatten_zones() -> void:
	var w := _map.w
	for z in _map.zones:
		var zx: int = z["x"]
		var zy: int = z["y"]
		var radius: float = z["radius"]
		var outer := radius + 2.5
		for y in range(floori(zy - outer), ceili(zy + outer) + 1):
			for x in range(floori(zx - outer), ceili(zx + outer) + 1):
				if not _map.in_bounds(x, y):
					continue
				var i := y * w + x
				var wobble := (_noise3.value(x * 0.7, y * 0.7) - 0.5) * 1.5
				var d := Geometry.distance(zx, zy, x, y) + wobble
				if d <= radius:
					_map.terrain[i] = TerrainDefs.ROCK
				elif d <= outer:
					var t := _map.terrain[i]
					if t == TerrainDefs.MOUNTAIN or t == TerrainDefs.LIQUID or t == TerrainDefs.FOREST:
						_map.terrain[i] = TerrainDefs.GROUND


## Gräbt Durchgänge, bis jede Zone von Zone 0 aus für Kettenfahrzeuge erreichbar ist.
func _ensure_connectivity() -> void:
	var pf := Pathfinder.new(_map)
	for guard in 12:
		var labels := pf.label_components(&"track")
		var z0: Dictionary = _map.zones[0]
		var base := labels[_map.idx(z0["x"], z0["y"])]
		var disconnected: Dictionary = {}
		for z: Dictionary in _map.zones:
			if labels[_map.idx(z["x"], z["y"])] != base:
				disconnected = z
				break
		if disconnected.is_empty():
			return
		_carve(z0, disconnected)


func _carve(a: Dictionary, b: Dictionary) -> void:
	var w := _map.w
	var h := _map.h
	var n := w * h
	var dist := PackedFloat64Array()
	dist.resize(n)
	dist.fill(INF)
	var parent := PackedInt32Array()
	parent.resize(n)
	parent.fill(-1)
	var heap := BinaryHeap.new(1024)
	var start := _map.idx(a["x"], a["y"])
	var goal := _map.idx(b["x"], b["y"])
	dist[start] = 0.0
	heap.push(start, 0.0)
	while heap.size > 0:
		var c := heap.pop()
		if c == goal:
			break
		var cx := c % w
		var cy := c / w
		for d in 4:
			var nx := cx + Geometry.DIR_X[d]
			var ny := cy + Geometry.DIR_Y[d]
			if nx < 1 or ny < 1 or nx >= w - 1 or ny >= h - 1:
				continue
			var ni := ny * w + nx
			var blocked := _map.terrain_speed(ni, &"track") <= 0.0
			var nd := dist[c] + (9.0 if blocked else 1.0) + _rng.next() * 0.2
			if nd < dist[ni]:
				dist[ni] = nd
				parent[ni] = c
				heap.push(ni, nd)
	var c := goal
	while c != -1:
		var cx := c % w
		var cy := c / w
		for off: Vector2i in [Vector2i(0, 0), Vector2i(1, 0), Vector2i(0, 1), Vector2i(1, 1)]:
			var x := cx + off.x
			var y := cy + off.y
			if not _map.in_bounds(x, y):
				continue
			var i := y * w + x
			var t := _map.terrain[i]
			if t == TerrainDefs.MOUNTAIN:
				_map.terrain[i] = TerrainDefs.ROCK
			elif t == TerrainDefs.LIQUID or t == TerrainDefs.FOREST:
				_map.terrain[i] = TerrainDefs.GROUND
		c = parent[c]


func _place_crystal_fields() -> void:
	var w := _map.w
	var h := _map.h
	var pf := Pathfinder.new(_map)
	var labels := pf.label_components(&"track")
	var z0: Dictionary = _map.zones[0]
	var main_comp := labels[_map.idx(z0["x"], z0["y"])]
	var richness := _field_richness
	fields = []
	var cx := w / 2.0
	var cy := h / 2.0
	# ein garantiertes Feld je Zone, zur Kartenmitte gerichtet
	for z in _map.zones:
		var zx: int = z["x"]
		var zy: int = z["y"]
		var zr: float = z["radius"]
		var base_ang := atan2(cy - zy, cx - zx)
		var placed := false
		var attempt := 0
		while attempt < 40 and not placed:
			attempt += 1
			var ang := base_ang + _rng.range_f(-1.1, 1.1)
			var d := zr + _rng.range_f(3.5, 6.5)
			var fx := Bits.js_round_i(zx + cos(ang) * d)
			var fy := Bits.js_round_i(zy + sin(ang) * d)
			if not _field_spot_ok(fx, fy, labels, main_comp, 2):
				continue
			fields.append(_paint_field(fx, fy, _rng.range_f(2.6, 3.4), 1.0 * richness))
			placed = true
		if not placed:
			var spot := _find_field_spot_near(zx, zy, zr + 2.0, labels, main_comp)
			if spot.x >= 0:
				fields.append(_paint_field(spot.x, spot.y, 3.0, richness))
	# zusätzliche Felder über die Karte verteilt
	var extra := _extra_fields if _extra_fields >= 0 else Bits.js_round_i(float(w * h) / 650.0)
	var k := 0
	var tries := 0
	while k < extra and tries < 600:
		tries += 1
		var fx := _rng.int_range(3, w - 4)
		var fy := _rng.int_range(3, h - 4)
		var too_close_zone := false
		for z in _map.zones:
			if Geometry.distance(z["x"], z["y"], fx, fy) < float(z["radius"]) + 5.0:
				too_close_zone = true
				break
		if too_close_zone:
			continue
		var too_close_field := false
		for f in fields:
			if Geometry.distance(f["x"], f["y"], fx, fy) < 8.0:
				too_close_field = true
				break
		if too_close_field:
			continue
		if not _field_spot_ok(fx, fy, labels, main_comp, 3):
			continue
		var with_spring := _rng.chance(0.45)
		fields.append(_paint_field(fx, fy, _rng.range_f(2.5, 4.2), richness * (1.15 if with_spring else 1.0)))
		if with_spring:
			_map.springs.append(Vector2i(fx, fy))
		k += 1


func _field_spot_ok(x: int, y: int, labels: PackedInt32Array, comp: int, min_capable: int) -> bool:
	if not _map.in_bounds(x, y):
		return false
	var i := _map.idx(x, y)
	if labels[i] != comp or not _map.can_hold_resource(i):
		return false
	var capable := 0
	for d in 8:
		var nx := x + Geometry.DIR_X[d]
		var ny := y + Geometry.DIR_Y[d]
		if _map.in_bounds(nx, ny) and _map.can_hold_resource(_map.idx(nx, ny)):
			capable += 1
	if capable < min_capable + 3:
		return false
	for z in _map.zones:
		if Geometry.distance(z["x"], z["y"], x, y) < float(z["radius"]) + 1.5:
			return false
	return true


## Nächster gültiger Feldplatz oder `Vector2i(-1, -1)`.
func _find_field_spot_near(x: float, y: float, min_dist: float, labels: PackedInt32Array, comp: int) -> Vector2i:
	for r in range(ceili(min_dist), 20):
		for k in 24:
			var a := (float(k) / 24.0) * PI * 2.0
			var fx := Bits.js_round_i(x + cos(a) * r)
			var fy := Bits.js_round_i(y + sin(a) * r)
			if _field_spot_ok(fx, fy, labels, comp, 1):
				return Vector2i(fx, fy)
	return Vector2i(-1, -1)


func _paint_field(fx: int, fy: int, radius: float, richness: float) -> Dictionary:
	var rr := ceili(radius + 1.0)
	for y in range(fy - rr, fy + rr + 1):
		for x in range(fx - rr, fx + rr + 1):
			if not _map.in_bounds(x, y):
				continue
			var i := _map.idx(x, y)
			if not _map.can_hold_resource(i):
				continue
			var in_zone := false
			for z in _map.zones:
				if Geometry.distance(z["x"], z["y"], x, y) < float(z["radius"]) + 0.8:
					in_zone = true
					break
			if in_zone:
				continue
			var d := Geometry.distance(fx, fy, x, y) + (_noise3.value(x * 0.9, y * 0.9) - 0.5) * 1.6
			if d > radius:
				continue
			var amount := float(TerrainDefs.RESOURCE_MAX) * minf(1.0, (0.3 + 0.75 * (1.0 - d / radius)) * richness) * (0.75 + 0.25 * _noise2.value(x * 1.3, y * 1.3))
			_map.resource[i] = maxi(_map.resource[i], maxi(120, Bits.js_round_i(amount)))
	return { "x": fx, "y": fy, "radius": radius }


func _place_decor() -> void:
	var w := _map.w
	var h := _map.h
	var kinds: Array = DECOR_KINDS.get(_map.biome, DECOR_KINDS["desert"])
	var count := Bits.js_round_i(float(w * h) / 45.0)
	var k := 0
	var tries := 0
	while k < count and tries < count * 10:
		tries += 1
		var x := _rng.int_range(0, w - 1)
		var y := _rng.int_range(0, h - 1)
		var i := _map.idx(x, y)
		var t := _map.terrain[i]
		if t == TerrainDefs.LIQUID or t == TerrainDefs.MOUNTAIN or t == TerrainDefs.FOREST:
			continue
		if _map.resource[i] > 0:
			continue
		var in_zone := false
		for z in _map.zones:
			if Geometry.distance(z["x"], z["y"], x, y) < float(z["radius"]) + 1.0:
				in_zone = true
				break
		if in_zone:
			continue
		_map.decor.append({
			"kind": _rng.pick(kinds),
			"x": x + _rng.range_f(0.2, 0.8),
			"y": y + _rng.range_f(0.2, 0.8),
			"variant": _rng.int_range(0, 3),
		})
		k += 1
