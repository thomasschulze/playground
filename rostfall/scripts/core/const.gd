class_name Const
extends RefCounted
## Spielkonstanten (src/core/constants.js).

const TILE := 32
const SIGHT := 9
const DIRS4: Array[Vector2i] = [Vector2i(0, -1), Vector2i(1, 0), Vector2i(0, 1), Vector2i(-1, 0)]
const DIRS8: Array[Vector2i] = [Vector2i(0, -1), Vector2i(1, 0), Vector2i(0, 1), Vector2i(-1, 0), Vector2i(1, -1), Vector2i(1, 1), Vector2i(-1, 1), Vector2i(-1, -1)]


## Tschebyschow-Abstand zweier Dinge mit .x/.y (Actor, Vector2i, Dictionary-Wrapper …).
static func dist(a: Variant, b: Variant) -> int:
	return maxi(absi(a.x - b.x), absi(a.y - b.y))


static func dist2(a: Variant, b: Variant) -> int:
	var dx: int = a.x - b.x
	var dy: int = a.y - b.y
	return dx * dx + dy * dy


static func lerp_f(a: float, b: float, t: float) -> float:
	return a + (b - a) * t
