extends TestCase
## GridOps (line, has_los, fov, find_path, bfs) gegen die Golden-Werte aus src/core/grid.js auf generierten Leveln.
## Phase 2 nutzt GoldenLevel (aus den Level-Dumps). Mit der echten Level-Klasse kommen in Phase 3 weitere Tests dazu.


func _level_for(key: String) -> GoldenLevel:
	var parts := key.split("/")
	var dump: Dictionary = Golden.load_json("levels_%s" % parts[0])["levels"][parts[1]]
	return GoldenLevel.new(dump)


func _pts(path: Variant) -> Variant:
	if path == null:
		return null
	var out: Array = []
	for p in path:
		out.append([p.x, p.y])
	return out


func _norm(arr: Variant) -> Variant:
	if arr == null:
		return null
	var out: Array = []
	for p in arr:
		out.append([int(p[0]), int(p[1])])
	return out


func test_line() -> void:
	var data: Dictionary = Golden.load_json("grid")["levels"]
	for key in data:
		for e in data[key]["lines"]:
			var a: Dictionary = e["a"]
			var b: Dictionary = e["b"]
			check_equal(_pts(GridOps.line(int(a["x"]), int(a["y"]), int(b["x"]), int(b["y"]))), _norm(e["pts"]), "line %s %s→%s" % [key, a, b])


func test_los() -> void:
	var data: Dictionary = Golden.load_json("grid")["levels"]
	for key in data:
		var level := _level_for(key)
		for e in data[key]["los"]:
			var a: Dictionary = e["a"]
			var b: Dictionary = e["b"]
			check_equal(GridOps.has_los(level, int(a["x"]), int(a["y"]), int(b["x"]), int(b["y"])), bool(e["r"]), "has_los %s %s→%s" % [key, a, b])


func test_fov_order() -> void:
	var data: Dictionary = Golden.load_json("grid")["levels"]
	for key in data:
		var level := _level_for(key)
		for e in data[key]["fov"]:
			var o: Dictionary = e["o"]
			var order: Array[int] = []
			var w := level.w
			GridOps.fov(level, int(o["x"]), int(o["y"]), int(e["r"]), func(x: int, y: int) -> void: order.append(y * w + x))
			check_equal(order, Golden.ints(e["order"]), "fov %s von %s Radius %s" % [key, o, e["r"]])


func test_find_path() -> void:
	var data: Dictionary = Golden.load_json("grid")["levels"]
	for key in data:
		var level := _level_for(key)
		var pass_fn := func(x: int, y: int) -> bool: return level.is_walkable(x, y) and not level.actor_at(x, y)
		for e in data[key]["paths"]:
			var a: Dictionary = e["a"]
			var b: Dictionary = e["b"]
			var opts: Dictionary = e["opts"]
			var path: Variant = GridOps.find_path(level, int(a["x"]), int(a["y"]), int(b["x"]), int(b["y"]), pass_fn,
				int(opts.get("maxNodes", 2500)), bool(opts.get("goalAdjacent", false)), bool(opts.get("allowGoal", false)))
			check_equal(_pts(path), _norm(e["path"]), "find_path %s %s→%s %s" % [key, a, b, opts])


func test_bfs() -> void:
	var data: Dictionary = Golden.load_json("grid")["levels"]
	for key in data:
		var level := _level_for(key)
		for e in data[key]["bfs"]:
			var o: Dictionary = e["o"]
			var dist := GridOps.bfs(level, int(o["x"]), int(o["y"]), func(x: int, y: int) -> bool: return level.is_walkable(x, y), int(e["maxDist"]))
			var expected := PackedInt32Array(Golden.ints(e["dist"]))
			check(dist == expected, "bfs %s von %s maxDist %s" % [key, o, e["maxDist"]])
