class_name GfxMath
extends RefCounted
## Kleine Hilfen der Grafikschicht (Gegenstück zu gfx/core/noise.js und projection.js).
## Die Sim darf diese Klasse nicht benutzen; hier ist Zufall erlaubt, aber `hash2` bleibt wertgleich zum JS,
## damit Streuung (Kristallvarianten, Baumpositionen …) dieselbe ist.

const MASK := 0xFFFFFFFF
const BAYER4: Array[float] = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5]


## Ganzzahl-Hash von (x, y, seed) → [0, 1), identisch zu `hash2` im JS.
static func hash2(x: int, y: int, seed_value: int = 0) -> float:
	var h := ((x & MASK) * 374761393 + (y & MASK) * 668265263 + (seed_value & MASK) * 1442695041) & MASK
	h = (((h ^ (h >> 13)) & MASK) * 1274126177) & MASK
	h = h ^ (h >> 16)
	return float(h) / 4294967296.0


## Bayer-4×4-Schwelle in (0, 1) für Pixel (x, y).
static func bayer(x: int, y: int) -> float:
	return (BAYER4[((y & 3) << 2) | (x & 3)] + 0.5) / 16.0


## Index der Blickrichtung (Winkel in rad, 0 = Osten) bei `n` Richtungen, wie `facingIndex` im JS.
static func facing_index(angle: float, n: int) -> int:
	var t := angle / TAU
	var r := int(floorf(t * float(n) + 0.5))
	return ((r % n) + n) % n


## Höhe z (Tiles) → Pixel nach oben (`altitudePx`).
static func altitude_px(z: float) -> float:
	return z * float(Const.TILE) * Const.ALTITUDE_DRAW_FACTOR


## JS-`Math.round` (halbe Werte nach oben).
static func js_round(v: float) -> int:
	return int(floorf(v + 0.5))
