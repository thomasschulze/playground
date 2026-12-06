class_name Rng
extends RefCounted
## Deterministischer Zufallsgenerator (mulberry32), bit-genau wie src/core/rng.js.
## Die Reihenfolge der Aufrufe bestimmt Level und Kampfverlauf – nie umordnen!

var s: int = 1


func _init(seed_value: int = 1) -> void:
	s = (seed_value & 0xFFFFFFFF)
	if s == 0:
		s = 1


func next() -> float:
	s = (s + 0x6D2B79F5) & 0xFFFFFFFF
	var t := s
	t = JsMath.imul(t ^ (t >> 15), t | 1) & 0xFFFFFFFF
	t = (t ^ (t + (JsMath.imul(t ^ (t >> 7), t | 61) & 0xFFFFFFFF))) & 0xFFFFFFFF
	return float((t ^ (t >> 14)) & 0xFFFFFFFF) / 4294967296.0


func float_in(a: float = 0.0, b: float = 1.0) -> float:
	return a + next() * (b - a)


## Ganzzahl in [a, b] (beide inklusive).
func int_in(a: int, b: int) -> int:
	return a + int(floor(next() * float(b - a + 1)))


func chance(p: float) -> bool:
	return next() < p


## Zufälliges Element (Array bleibt unverändert).
func pick(arr: Array) -> Variant:
	return arr[int(floor(next() * float(arr.size())))]


## Fisher-Yates wie in JS; mischt in place und gibt das Array zurück.
func shuffle(arr: Array) -> Array:
	var i := arr.size() - 1
	while i > 0:
		var j := int(floor(next() * float(i + 1)))
		var tmp = arr[i]
		arr[i] = arr[j]
		arr[j] = tmp
		i -= 1
	return arr


## entries: [[wert, gewicht], ...]
func weighted(entries: Array) -> Variant:
	var total := 0.0
	for e in entries:
		total += float(e[1])
	var r := next() * total
	for e in entries:
		r -= float(e[1])
		if r <= 0.0:
			return e[0]
	return entries[entries.size() - 1][0]


## Positionsunabhängiger Hash (x, y, Seed) → [0, 1). Wie `hash2` in rng.js, inkl. Double-Rundung bei großen Seeds.
static func hash2(x: float, y: float, seed_value: float = 0.0) -> float:
	var h := JsMath.to_int32(x * 374761393.0 + y * 668265263.0 + seed_value * 2147483647.0)
	h = JsMath.imul(h ^ ((h & 0xFFFFFFFF) >> 13), 1274126177)
	return float((h ^ ((h & 0xFFFFFFFF) >> 16)) & 0xFFFFFFFF) / 4294967296.0
