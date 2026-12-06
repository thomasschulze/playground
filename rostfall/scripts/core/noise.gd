class_name ValueNoise
extends RefCounted
## Weicher Value-Noise (src/core/noise.js). Alle Parameter sind float, damit `scale / 2` keine Ganzzahldivision wird.


static func _smooth(t: float) -> float:
	return t * t * (3.0 - 2.0 * t)


static func vnoise(x: float, y: float, scale: float, seed_value: float = 0.0) -> float:
	var fx := x / scale
	var fy := y / scale
	var x0 := floorf(fx)
	var y0 := floorf(fy)
	var tx := _smooth(fx - x0)
	var ty := _smooth(fy - y0)
	var a := Rng.hash2(x0, y0, seed_value)
	var b := Rng.hash2(x0 + 1.0, y0, seed_value)
	var c := Rng.hash2(x0, y0 + 1.0, seed_value)
	var d := Rng.hash2(x0 + 1.0, y0 + 1.0, seed_value)
	return (a + (b - a) * tx) * (1.0 - ty) + (c + (d - c) * tx) * ty


static func fbm(x: float, y: float, scale: float, seed_value: float = 0.0) -> float:
	return vnoise(x, y, scale, seed_value) * 0.6 + vnoise(x, y, scale / 2.0, seed_value + 7.0) * 0.3 + vnoise(x, y, scale / 4.0, seed_value + 13.0) * 0.1
