class_name Geometry
extends RefCounted
## Kleine Mathe-Helfer im Tile-Raum. Winkel: Radiant, 0 = Osten, +π/2 = Süden.

const DIR_X: Array[int] = [1, 0, -1, 0, 1, -1, -1, 1]
const DIR_Y: Array[int] = [0, 1, 0, -1, 1, 1, -1, -1]


## Kürzeste vorzeichenbehaftete Differenz von Winkel a nach b in (−π, π].
static func angle_diff(a: float, b: float) -> float:
	var d := fmod(b - a, TAU)
	if d > PI:
		d -= TAU
	elif d <= -PI:
		d += TAU
	return d


## Normiert einen Winkel auf [0, TAU).
static func normalize_angle(a: float) -> float:
	a = fmod(a, TAU)
	return a + TAU if a < 0.0 else a


## Dreht `current` um höchstens `max_step` Radiant auf `target` zu.
static func rotate_toward(current: float, target: float, max_step: float) -> float:
	var d := angle_diff(current, target)
	if absf(d) <= max_step:
		return normalize_angle(target)
	return normalize_angle(current + signf(d) * max_step)


static func distance(ax: float, ay: float, bx: float, by: float) -> float:
	var dx := bx - ax
	var dy := by - ay
	return sqrt(dx * dx + dy * dy)


## Abstand eines Punktes zu einem achsenparallelen Rechteck (0 innen).
static func distance_to_rect(px: float, py: float, rx: float, ry: float, rw: float, rh: float) -> float:
	var cx := rx if px < rx else (rx + rw if px > rx + rw else px)
	var cy := ry if py < ry else (ry + rh if py > ry + rh else py)
	var dx := px - cx
	var dy := py - cy
	return sqrt(dx * dx + dy * dy)


## Quadratische Ringsuche um (cx, cy): Ringe r = min_r..max_r (Chebyshev), je Ring zeilenweise.
## Liefert das erste „wahre“ Ergebnis von `visit(x, y, r)` oder `null`.
static func ring_search(cx: int, cy: int, max_r: int, visit: Callable, min_r: int = 0) -> Variant:
	for r in range(min_r, max_r + 1):
		for oy in range(-r, r + 1):
			for ox in range(-r, r + 1):
				if maxi(absi(ox), absi(oy)) != r:
					continue
				var found: Variant = visit.call(cx + ox, cy + oy, r)
				if found:
					return found
	return null
