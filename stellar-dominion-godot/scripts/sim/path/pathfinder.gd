class_name Pathfinder
extends RefCounted
## Raster-A* (8 Richtungen, kein Eckenschneiden) mit Kosten je Bewegungsklasse sowie statische
## Zusammenhangskomponenten (nur Gelände) für schnelle Unerreichbarkeitsprüfung.

const SQRT2 := 1.4142135623730951
const MOVE_CLASSES: Array[StringName] = [EntityClass.MOVE_FOOT, EntityClass.MOVE_WHEEL, EntityClass.MOVE_TRACK, EntityClass.MOVE_BEAST]

var map: GameMap
var _g := PackedFloat64Array()
var _parent := PackedInt32Array()
var _seen := PackedInt64Array()
var _closed := PackedInt64Array()
var _generation := 0
var _heap := BinaryHeap.new(2048)
## Komponenten-Labels je Bewegungsklasse (PackedInt32Array, 0 = unpassierbar).
var components: Dictionary = {}


func _init(game_map: GameMap) -> void:
	map = game_map
	var n := map.w * map.h
	_g.resize(n)
	_parent.resize(n)
	_seen.resize(n)
	_closed.resize(n)


## Labels neu berechnen (nach Geländeänderungen).
func rebuild_components() -> void:
	for mc in MOVE_CLASSES:
		components[mc] = label_components(mc)


## Komponenten-Id je Feld (0 = unpassierbar).
func label_components(move_class: StringName) -> PackedInt32Array:
	var w := map.w
	var h := map.h
	var labels := PackedInt32Array()
	labels.resize(w * h)
	var stack: Array[int] = []
	var next := 0
	for i in w * h:
		if labels[i] != 0 or map.terrain_speed(i, move_class) <= 0.0:
			continue
		next += 1
		labels[i] = next
		stack.push_back(i)
		while not stack.is_empty():
			var c: int = stack.pop_back()
			var cx := c % w
			var cy := c / w
			for d in 8:
				var nx := cx + Geometry.DIR_X[d]
				var ny := cy + Geometry.DIR_Y[d]
				if nx < 0 or ny < 0 or nx >= w or ny >= h:
					continue
				var ni := ny * w + nx
				if labels[ni] != 0 or map.terrain_speed(ni, move_class) <= 0.0:
					continue
				if d >= 4 and (map.terrain_speed(cy * w + nx, move_class) <= 0.0 or map.terrain_speed(ny * w + cx, move_class) <= 0.0):
					continue
				labels[ni] = next
				stack.push_back(ni)
	return labels


## Statische Komponente von Feld i (0 = unpassierbar).
func component_of(move_class: StringName, i: int) -> int:
	if move_class == EntityClass.MOVE_AIR:
		return 1
	if not components.has(move_class):
		components[move_class] = label_components(move_class)
	return (components[move_class] as PackedInt32Array)[i]


## Ist `goal` statisch nicht von `start` erreichbar, liefert dies das nächstgelegene Feld zum Ziel in
## der Komponente des Starts; sonst `goal`.
func reachable_goal(start: int, goal: int, move_class: StringName) -> int:
	var comp := component_of(move_class, start)
	if comp == 0 or component_of(move_class, goal) == comp:
		return goal
	var w := map.w
	var labels: PackedInt32Array = components[move_class]
	var gx := goal % w
	var gy := goal / w
	var best := start
	var best_d := INF
	for i in labels.size():
		if labels[i] != comp:
			continue
		var dx := (i % w) - gx
		var dy := (i / w) - gy
		var d := float(dx * dx + dy * dy)
		if d < best_d:
			best_d = d
			best = i
	return best


func heuristic(a: int, b: int) -> float:
	var w := map.w
	var dx := absi((a % w) - (b % w))
	var dy := absi((a / w) - (b / w))
	return 0.9 * (float(maxi(dx, dy)) + (SQRT2 - 1.0) * float(mini(dx, dy)))


## Pfad aus Feldindizes von `start` (exklusiv) bis `goal` (inklusiv). Ist das Ziel blockiert/unerreichbar,
## führt der Pfad zum nächstgelegenen erreichbaren Feld. Leer, wenn schon dort oder kein Fortschritt möglich.
## `extra_cost`: optionales Callable(i) -> float; `max_nodes` 0 = unbegrenzt (w*h).
func find_path(start: int, goal: int, move_class: StringName, extra_cost: Callable = Callable(), max_nodes: int = 0) -> PackedInt32Array:
	var result := PackedInt32Array()
	if start == goal:
		return result
	var w := map.w
	var h := map.h
	goal = reachable_goal(start, goal, move_class)
	if start == goal:
		return result
	_generation += 1
	var gen := _generation
	var heap := _heap
	var g := _g
	var parent := _parent
	var seen := _seen
	var closed := _closed
	var has_extra := extra_cost.is_valid()
	var limit := max_nodes if max_nodes > 0 else w * h
	heap.clear()
	g[start] = 0.0
	seen[start] = gen
	parent[start] = -1
	var best := start
	var best_h := heuristic(start, goal)
	heap.push(start, best_h)
	var expanded := 0
	while heap.size > 0:
		var cur := heap.pop()
		if closed[cur] == gen:
			continue
		if cur == goal:
			best = cur
			break
		closed[cur] = gen
		expanded += 1
		if expanded > limit:
			break
		var cx := cur % w
		var cy := cur / w
		var gc := g[cur]
		for d in 8:
			var nx := cx + Geometry.DIR_X[d]
			var ny := cy + Geometry.DIR_Y[d]
			if nx < 0 or ny < 0 or nx >= w or ny >= h:
				continue
			var ni := ny * w + nx
			if closed[ni] == gen:
				continue
			var sp := map.speed_at(ni, move_class)
			if sp <= 0.0:
				continue
			if d >= 4 and (map.speed_at(cy * w + nx, move_class) <= 0.0 or map.speed_at(ny * w + cx, move_class) <= 0.0):
				continue
			var cost := (SQRT2 if d >= 4 else 1.0) / sp
			if has_extra:
				cost += float(extra_cost.call(ni))
			var ng := gc + cost
			if seen[ni] != gen or ng < g[ni]:
				seen[ni] = gen
				g[ni] = ng
				parent[ni] = cur
				var hh := heuristic(ni, goal)
				heap.push(ni, ng + hh)
				if hh < best_h:
					best_h = hh
					best = ni
	if best == start:
		return result
	var c := best
	while c != start and c != -1:
		result.append(c)
		c = parent[c]
	result.reverse()
	return result
