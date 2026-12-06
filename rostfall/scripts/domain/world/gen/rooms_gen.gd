class_name RoomsGen
extends RefCounted
## Räume per BSP + Gänge (src/world/gen/rooms.js). Liefert Räume in Reihenfolge (erster = Start, entferntester = Ziel/Boss).
## Reihenfolge der RNG-Aufrufe unverändert lassen!

var _rng: Rng
var _L: Level
var _w: int
var _h: int
var _rooms: Array[Dictionary] = []
var _floor_tile: int
var _cx := 0  # laufende Gang-Position (im JS-Original Closure-Variablen x/y)
var _cy := 0


## params: {id, name, w, h, depth, seed, biome, floorTile, wallTile, altFloor, bossRoom}
## Liefert {level, rooms, start, far, rng}.
static func generate(p: Dictionary) -> Dictionary:
	return RoomsGen.new()._run(p)


func _run(p: Dictionary) -> Dictionary:
	_w = p["w"]
	_h = p["h"]
	var seed_value: int = p["seed"]
	_rng = Rng.new(seed_value)
	_L = Level.new(p["id"], p["name"], p["biome"], _w, _h, p["depth"], seed_value)
	_floor_tile = p["floorTile"]
	var alt_floor: int = p["altFloor"]
	_L.tiles.fill(p["wallTile"])
	_split(1, 1, _w - 2, _h - 2, 0)
	# Räume graben
	for r in _rooms:
		for y in range(r["y"], r["y"] + r["h"]):
			for x in range(r["x"], r["x"] + r["w"]):
				_dig(x, y, alt_floor if ValueNoise.fbm(float(x), float(y), 4.0, float(seed_value)) > 0.5 else _floor_tile)
	# Gänge: jeden Raum mit dem nächsten verbinden
	var linked: Array[Dictionary] = [_rooms[0]]
	var rest: Array[Dictionary] = _rooms.slice(1)
	while rest.size() > 0:
		var bi := 0
		var bj := 0
		var bd := 1000000000.0
		for i in rest.size():
			for j in linked.size():
				var d := absi(rest[i]["cx"] - linked[j]["cx"]) + absi(rest[i]["cy"] - linked[j]["cy"])
				if float(d) < bd:
					bd = float(d)
					bi = i
					bj = j
		var r: Dictionary = rest[bi]
		rest.remove_at(bi)
		_corridor(linked[bj], r)
		linked.append(r)
	# zusätzliche Rundgänge
	var k := 0
	while k < 3 and _rooms.size() > 4:
		var a: Dictionary = _rng.pick(_rooms)
		var b: Dictionary = _rng.pick(_rooms)
		_corridor(a, b)
		k += 1
	# Start = erster Raum; Ziel = am weitesten entfernter Raum
	var start: Dictionary = _rooms[0]
	var far: Dictionary = _rooms[0]
	var fd := -1
	for r in _rooms:
		var d := absi(r["cx"] - start["cx"]) + absi(r["cy"] - start["cy"])
		if d > fd:
			fd = d
			far = r
	if p["bossRoom"]:
		var bw := 15
		var bh := 11
		var bx := maxi(2, mini(_w - bw - 2, far["cx"] - (bw >> 1)))
		var by := maxi(2, mini(_h - bh - 2, far["cy"] - (bh >> 1)))
		for y in range(by, by + bh):
			for x in range(bx, bx + bw):
				_dig(x, y, _floor_tile)
		far = {"x": bx, "y": by, "w": bw, "h": bh, "cx": bx + (bw >> 1), "cy": by + (bh >> 1), "boss": true}
		_rooms.append(far)
		var far_idx := _rooms.size() - 1
		var best: Dictionary = _rooms[0]
		for i in _rooms.size():
			var r: Dictionary = _rooms[i]
			if i != far_idx and absi(r["cx"] - far["cx"]) + absi(r["cy"] - far["cy"]) < absi(best["cx"] - far["cx"]) + absi(best["cy"] - far["cy"]):
				best = r
		_corridor(far, best)
	_L.meta = {"rooms": _rooms}
	return {"level": _L, "rooms": _rooms, "start": start, "far": far, "rng": _rng}


func _dig(x: int, y: int, t: int) -> void:
	if x > 0 and y > 0 and x < _w - 1 and y < _h - 1:
		_L.tiles[y * _w + x] = t


func _split(x: int, y: int, ww: int, hh: int, d: int) -> void:
	var min_leaf := 14.0
	if d > 4 or (float(ww) < min_leaf * 1.6 and float(hh) < min_leaf * 1.6) or (d > 1 and _rng.chance(0.12)):
		var rw := _rng.int_in(6, maxi(6, mini(13, ww - 3)))
		var rh := _rng.int_in(5, maxi(5, mini(10, hh - 3)))
		var rx := x + _rng.int_in(1, maxi(1, ww - rw - 1))
		var ry := y + _rng.int_in(1, maxi(1, hh - rh - 1))
		if rx + rw < _w - 1 and ry + rh < _h - 1:
			_rooms.append({"x": rx, "y": ry, "w": rw, "h": rh, "cx": rx + (rw >> 1), "cy": ry + (rh >> 1)})
		return
	var horiz: bool
	if ww < hh:
		horiz = true
	elif hh < ww:
		horiz = false
	else:
		horiz = _rng.chance(0.5)
	if horiz:
		var s := _rng.int_in(int(floor(float(hh) * 0.4)), int(floor(float(hh) * 0.6)))
		_split(x, y, ww, s, d + 1)
		_split(x, y + s, ww, hh - s, d + 1)
	else:
		var s := _rng.int_in(int(floor(float(ww) * 0.4)), int(floor(float(ww) * 0.6)))
		_split(x, y, s, hh, d + 1)
		_split(x + s, y, ww - s, hh, d + 1)


func _corridor(a: Dictionary, b: Dictionary) -> void:
	_cx = a["cx"]
	_cy = a["cy"]
	var horiz_first := _rng.chance(0.5)
	var wide := _rng.chance(0.4)
	if horiz_first:
		_step(b["cx"], _cy, wide)
		_step(b["cx"], b["cy"], wide)
	else:
		_step(_cx, b["cy"], wide)
		_step(b["cx"], b["cy"], wide)


func _step(tx: int, ty: int, wide: bool) -> void:
	while _cx != tx:
		_cx += signi(tx - _cx)
		_dig(_cx, _cy, _floor_tile)
		if wide:
			_dig(_cx, _cy + 1, _floor_tile)
	while _cy != ty:
		_cy += signi(ty - _cy)
		_dig(_cx, _cy, _floor_tile)
		if wide:
			_dig(_cx + 1, _cy, _floor_tile)
