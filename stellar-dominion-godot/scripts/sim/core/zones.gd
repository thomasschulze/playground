class_name Zones
extends RefCounted
## Kompassposition → Mittelpunkt einer Startzone.


## `corner`: 'nw','n','ne','e','se','s','sw','w' oder anderes (= Mitte). `margin` < 0: automatisch.
static func zone_center(corner: String, w: int, h: int, margin: int = -1) -> Vector2i:
	var m := margin if margin >= 0 else (10 if mini(w, h) >= 60 else 9)
	var cx := w / 2
	var cy := h / 2
	var left := m
	var right := w - 1 - m
	var top := m
	var bottom := h - 1 - m
	match corner:
		"nw": return Vector2i(left, top)
		"n": return Vector2i(cx, top)
		"ne": return Vector2i(right, top)
		"e": return Vector2i(right, cy)
		"se": return Vector2i(right, bottom)
		"s": return Vector2i(cx, bottom)
		"sw": return Vector2i(left, bottom)
		"w": return Vector2i(left, cy)
		_: return Vector2i(cx, cy)
