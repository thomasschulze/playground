class_name GridOps
extends RefCounted
## Raster-Algorithmen (src/core/grid.js): Bresenham, Sichtlinie, Shadowcasting-FOV, A*, BFS.
## `level` ist untypisiert (Duck-Typing): nötig sind `w`, `h`, `in_bounds(x, y)`, `is_opaque(x, y)` und `is_walkable(x, y)`.
## Die Reihenfolge der Richtungen und der Heap-Algorithmus sind 1:1 aus JS übernommen (Gleichstände!).

const _XX := [1, 0, 0, -1, -1, 0, 0, 1]
const _XY := [0, 1, -1, 0, 0, -1, 1, 0]
const _YX := [0, 1, 1, 0, 0, -1, -1, 0]
const _YY := [1, 0, 0, 1, -1, 0, 0, -1]


## Bresenham-Linie inklusive Start und Ende.
static func line(x0: int, y0: int, x1: int, y1: int) -> Array[Vector2i]:
	var pts: Array[Vector2i] = []
	var dx := absi(x1 - x0)
	var dy := absi(y1 - y0)
	var sx := 1 if x0 < x1 else -1
	var sy := 1 if y0 < y1 else -1
	var err := dx - dy
	var x := x0
	var y := y0
	while true:
		pts.append(Vector2i(x, y))
		if x == x1 and y == y1:
			break
		var e2 := err * 2
		if e2 > -dy:
			err -= dy
			x += sx
		if e2 < dx:
			err += dx
			y += sy
	return pts


## Sichtlinie: kein undurchsichtiges Feld zwischen den Endpunkten.
static func has_los(level: Variant, x0: int, y0: int, x1: int, y1: int) -> bool:
	var l := line(x0, y0, x1, y1)
	for i in range(1, l.size() - 1):
		if level.is_opaque(l[i].x, l[i].y):
			return false
	return true


## Rekursives Shadowcasting. `visit` (Callable(x, y)) wird für jedes sichtbare Feld aufgerufen (auch mehrfach).
static func fov(level: Variant, ox: int, oy: int, radius: int, visit: Callable) -> void:
	visit.call(ox, oy)
	var r2 := radius * radius
	for o in 8:
		_cast(level, ox, oy, radius, r2, visit, 1, 1.0, 0.0, _XX[o], _XY[o], _YX[o], _YY[o])


static func _cast(level: Variant, ox: int, oy: int, radius: int, r2: int, visit: Callable, row: int, start_in: float, end: float, xx: int, xy: int, yx: int, yy: int) -> void:
	var start := start_in
	if start < end:
		return
	var new_start := start
	var j := row
	while j <= radius:
		var blocked := false
		var dx := -j
		var dy := -j
		while dx <= 0:
			var cx := ox + dx * xx + dy * xy
			var cy := oy + dx * yx + dy * yy
			var l_s := (float(dx) - 0.5) / (float(dy) + 0.5)
			var r_s := (float(dx) + 0.5) / (float(dy) - 0.5)
			if start < r_s:
				dx += 1
				continue
			if end > l_s:
				break
			if dx * dx + dy * dy <= r2 + radius:
				visit.call(cx, cy)
			var opaque: bool = level.is_opaque(cx, cy)
			if blocked:
				if opaque:
					new_start = r_s
					dx += 1
					continue
				blocked = false
				start = new_start
			elif opaque and j < radius:
				blocked = true
				_cast(level, ox, oy, radius, r2, visit, j + 1, start, l_s, xx, xy, yx, yy)
				new_start = r_s
			dx += 1
		if blocked:
			break
		j += 1


## Binärer Min-Heap (Knoten, Priorität) – Tauschlogik identisch zu JS, damit Gleichstände gleich aufgelöst werden.
class _Heap extends RefCounted:
	var nodes: Array[int] = []
	var prios: Array[float] = []

	func size() -> int:
		return nodes.size()

	func push(n: int, p: float) -> void:
		nodes.append(n)
		prios.append(p)
		var i := nodes.size() - 1
		while i > 0:
			var q := (i - 1) >> 1
			if prios[q] <= prios[i]:
				break
			_swap(q, i)
			i = q

	func pop() -> int:
		var top := nodes[0]
		var last_n: int = nodes.pop_back()
		var last_p: float = prios.pop_back()
		if nodes.size() > 0:
			nodes[0] = last_n
			prios[0] = last_p
			var i := 0
			while true:
				var l := i * 2 + 1
				var r := l + 1
				var m := i
				if l < nodes.size() and prios[l] < prios[m]:
					m = l
				if r < nodes.size() and prios[r] < prios[m]:
					m = r
				if m == i:
					break
				_swap(m, i)
				i = m
		return top

	func _swap(a: int, b: int) -> void:
		var tn := nodes[a]
		nodes[a] = nodes[b]
		nodes[b] = tn
		var tp := prios[a]
		prios[a] = prios[b]
		prios[b] = tp


## A* auf dem Raster, 8 Richtungen, keine Diagonalen durch Ecken. Gibt Array[Vector2i] (ohne Startfeld) oder null zurück.
## passable: Callable(x, y) -> bool. Das Ziel selbst darf blockiert sein, wenn allow_goal (und nicht goal_adjacent).
static func find_path(level: Variant, sx: int, sy: int, gx: int, gy: int, passable: Callable, max_nodes: int = 2500, goal_adjacent: bool = false, allow_goal: bool = false) -> Variant:
	var w: int = level.w
	var start_key := sy * w + sx
	var open := _Heap.new()
	var g := {start_key: 0.0}
	var from := {}
	open.push(start_key, float(maxi(absi(sx - gx), absi(sy - gy))))
	var nodes := 0
	while open.size() > 0:
		var can_go := nodes < max_nodes
		nodes += 1
		if not can_go:
			break
		var cur := open.pop()
		var cx := cur % w
		var cy := cur / w
		var at_goal_now: bool
		if goal_adjacent:
			at_goal_now = maxi(absi(cx - gx), absi(cy - gy)) <= 1 and not (cx == gx and cy == gy)
		else:
			at_goal_now = cx == gx and cy == gy
		if at_goal_now:
			var path: Array[Vector2i] = []
			var k := cur
			while k != start_key:
				path.append(Vector2i(k % w, k / w))
				k = from[k]
			path.reverse()
			return path
		for d in Const.DIRS8:
			var nx := cx + d.x
			var ny := cy + d.y
			if not level.in_bounds(nx, ny):
				continue
			var at_goal := nx == gx and ny == gy
			if not passable.call(nx, ny) and not (at_goal and not goal_adjacent and allow_goal):
				continue
			if d.x != 0 and d.y != 0 and (not level.is_walkable(cx + d.x, cy) or not level.is_walkable(cx, cy + d.y)):
				continue
			var ng: float = float(g[cur]) + (1.01 if (d.x != 0 and d.y != 0) else 1.0)
			var nk := ny * w + nx
			if g.has(nk) and float(g[nk]) <= ng:
				continue
			g[nk] = ng
			from[nk] = cur
			open.push(nk, ng + float(maxi(absi(nx - gx), absi(ny - gy))))
	return null


## Flutfüllung (BFS): Distanz je Feld, −1 = nicht erreicht. Indizierung y * w + x.
static func bfs(level: Variant, sx: int, sy: int, passable: Callable, max_dist: int = 999) -> PackedInt32Array:
	var w: int = level.w
	var dist := PackedInt32Array()
	dist.resize(level.w * level.h)
	dist.fill(-1)
	var qx: Array[int] = [sx]
	var qy: Array[int] = [sy]
	dist[sy * w + sx] = 0
	var i := 0
	while i < qx.size():
		var x := qx[i]
		var y := qy[i]
		i += 1
		var d := dist[y * w + x]
		if d >= max_dist:
			continue
		for dir in Const.DIRS8:
			var nx := x + dir.x
			var ny := y + dir.y
			if not level.in_bounds(nx, ny) or dist[ny * w + nx] >= 0 or not passable.call(nx, ny):
				continue
			if dir.x != 0 and dir.y != 0 and (not level.is_walkable(x + dir.x, y) or not level.is_walkable(x, y + dir.y)):
				continue
			dist[ny * w + nx] = d + 1
			qx.append(nx)
			qy.append(ny)
	return dist


## Darf von (ax,ay) nach (bx,by) gegangen/angegriffen werden (Nachbarfeld, keine Ecken schneiden)?
static func adjacent_ok(level: Variant, ax: int, ay: int, bx: int, by: int) -> bool:
	var dx := bx - ax
	var dy := by - ay
	if maxi(absi(dx), absi(dy)) != 1:
		return false
	if dx != 0 and dy != 0 and (not level.is_walkable(ax + dx, ay) or not level.is_walkable(ax, ay + dy)):
		return false
	return true


## Alle Felder im Quadrat mit Radius r um (cx, cy), dx außen, dy innen (Reihenfolge wie in JS).
static func area_tiles(cx: int, cy: int, r: int) -> Array:
	var out: Array = []
	for dx in range(-r, r + 1):
		for dy in range(-r, r + 1):
			out.append(Vector2i(cx + dx, cy + dy))
	return out
