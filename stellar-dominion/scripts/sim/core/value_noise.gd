class_name ValueNoise
extends RefCounted
## Seeded 2D-Value-Noise mit fraktaler Brownscher Bewegung (deterministisch, Port von noise.js).

var _s: int


func _init(seed_value: int) -> void:
	_s = Bits.i32(seed_value)


func _hash(x: int, y: int) -> float:
	var h := (Bits.imul(x, 374761393) + Bits.imul(y, 668265263) + Bits.imul(_s, 1274126177)) & Bits.MASK
	h = Bits.imul(h ^ (h >> 13), 1274126177)
	h ^= h >> 16
	return float(h) / 4294967296.0


static func _smooth(t: float) -> float:
	return t * t * (3.0 - 2.0 * t)


## Einzelne Oktave in [0, 1).
func value(x: float, y: float) -> float:
	var xi := floori(x)
	var yi := floori(y)
	var u := _smooth(x - xi)
	var v := _smooth(y - yi)
	var a := _hash(xi, yi)
	var b := _hash(xi + 1, yi)
	var c := _hash(xi, yi + 1)
	var d := _hash(xi + 1, yi + 1)
	return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v


## Fraktales Rauschen in [0, 1).
func fbm(x: float, y: float, octaves: int = 4) -> float:
	var total := 0.0
	var amp := 0.5
	var freq := 1.0
	var norm := 0.0
	for i in octaves:
		total += amp * value(x * freq + i * 17.3, y * freq - i * 9.1)
		norm += amp
		amp *= 0.5
		freq *= 2.0
	return total / norm
