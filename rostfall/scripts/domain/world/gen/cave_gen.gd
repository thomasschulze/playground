class_name CaveGen
extends RefCounted
## Höhlenartige Ruinenlandschaft per zellulärem Automaten; die größte zusammenhängende Fläche bleibt (src/world/gen/cave.js).
## Reihenfolge der RNG-Aufrufe unverändert lassen!

const T = preload("res://scripts/data/tiles.gd").T


## Liefert {level, cells: Array[Vector2i], rng}.
static func generate(id: String, name: String, w: int, h: int, depth: int, seed_value: int, biome: String) -> Dictionary:
	var rng := Rng.new(seed_value)
	var L := Level.new(id, name, biome, w, h, depth, seed_value)
	var open := PackedByteArray()
	open.resize(w * h)
	for attempt in 8:
		open = PackedByteArray()
		open.resize(w * h)
		for y in range(1, h - 1):
			for x in range(1, w - 1):
				open[y * w + x] = 1 if rng.chance(0.6) else 0
		for it in 4:
			var n := PackedByteArray()
			n.resize(w * h)
			for y in range(1, h - 1):
				for x in range(1, w - 1):
					var c := _count(open, w, x, y)
					if open[y * w + x] != 0:
						n[y * w + x] = 1 if c >= 4 else 0
					else:
						n[y * w + x] = 1 if c >= 6 else 0
			open = n
		var total := 0
		for i in w * h:
			total += open[i]
		if float(total) > float(w * h) * 0.42:
			break
	# größte Region (4er-Nachbarschaft)
	var seen := PackedInt32Array()
	seen.resize(w * h)
	seen.fill(-1)
	var best := -1
	var best_size := 0
	var rid := 0
	var dirs4 := [Vector2i(1, 0), Vector2i(-1, 0), Vector2i(0, 1), Vector2i(0, -1)]
	for i in w * h:
		if open[i] == 0 or seen[i] >= 0:
			continue
		var q: Array[int] = [i]
		seen[i] = rid
		var k := 0
		while k < q.size():
			var c := q[k]
			k += 1
			var cx := c % w
			var cy := c / w
			for d in dirs4:
				var j: int = (cy + d.y) * w + cx + d.x
				if open[j] != 0 and seen[j] < 0:
					seen[j] = rid
					q.append(j)
		if q.size() > best_size:
			best_size = q.size()
			best = rid
		rid += 1
	for i in w * h:
		open[i] = 1 if seen[i] == best else 0
	# Gelände: Wandtyp-Mix und Bodenmaterial
	var fseed := float(seed_value)
	for y in h:
		for x in w:
			var i := y * w + x
			if open[i] != 0:
				var n := ValueNoise.fbm(float(x), float(y), 6.0, fseed)
				var m := ValueNoise.fbm(float(x), float(y), 9.0, fseed + 3.0)
				if n > 0.6:
					L.tiles[i] = T["GRAS"]
				elif n < 0.32:
					L.tiles[i] = T["BETON"] if m > 0.5 else T["ERDE"]
				else:
					L.tiles[i] = T["BETON"] if m > 0.55 else T["ASPHALT"]
			else:
				L.tiles[i] = T["ZIEGELWAND"] if ValueNoise.fbm(float(x), float(y), 5.0, fseed + 11.0) > 0.52 else T["SCHUTTWAND"]
	var cells: Array[Vector2i] = []
	for i in w * h:
		if open[i] != 0:
			cells.append(Vector2i(i % w, i / w))
	L.meta = {"ambient": "ruinen", "cells": null}
	return {"level": L, "cells": cells, "rng": rng}


static func _count(a: PackedByteArray, w: int, x: int, y: int) -> int:
	var c := 0
	for d in Const.DIRS8:
		c += a[(y + d.y) * w + x + d.x]
	return c
