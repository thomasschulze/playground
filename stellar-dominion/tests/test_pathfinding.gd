extends TestCase


func test_straight_path_on_open_ground() -> void:
	var world := SimHelpers.create_test_world()
	var m := world.map
	var path := world.pathfinder.find_path(m.idx(2, 2), m.idx(10, 2), &"track")
	check_equal(path.size(), 8, "Pfadlänge")
	check_equal(path[path.size() - 1], m.idx(10, 2), "Ziel")


func test_path_goes_around_wall_without_cutting_corners() -> void:
	var world := SimHelpers.create_test_world()
	var m := world.map
	SimHelpers.paint(world, 8, 0, 8, 20, TerrainDefs.MOUNTAIN)
	var path := world.pathfinder.find_path(m.idx(4, 5), m.idx(12, 5), &"track")
	check(path.size() > 0, "Pfad gefunden")
	check_equal(path[path.size() - 1], m.idx(12, 5), "Ziel")
	var prev := m.idx(4, 5)
	var detours := false
	for i in path:
		check(m.is_passable(i, &"track"), "Pfadfeld passierbar")
		var dx := (i % m.w) - (prev % m.w)
		var dy := (i / m.w) - (prev / m.w)
		if dx != 0 and dy != 0:
			check(m.is_passable(prev + dx, &"track") and m.is_passable(prev + dy * m.w, &"track"), "keine Ecken geschnitten")
		if i / m.w > 20:
			detours = true
		prev = i
	check(detours, "Umweg unter der Wand")


func test_infantry_crosses_mountains_vehicles_do_not() -> void:
	var world := SimHelpers.create_test_world()
	var m := world.map
	SimHelpers.paint(world, 8, 0, 8, m.h - 1, TerrainDefs.MOUNTAIN)
	var foot := world.pathfinder.find_path(m.idx(4, 5), m.idx(12, 5), &"foot")
	check_equal(foot[foot.size() - 1], m.idx(12, 5), "Infanterie kommt hinüber")
	var track := world.pathfinder.find_path(m.idx(4, 5), m.idx(12, 5), &"track")
	var end := track[track.size() - 1] if track.size() > 0 else m.idx(4, 5)
	check(end % m.w < 8, "Fahrzeug bleibt auf seiner Seite")
	check(world.pathfinder.component_of(&"track", m.idx(4, 5)) != world.pathfinder.component_of(&"track", m.idx(12, 5)), "getrennte Komponenten")


func test_buildings_block_paths_dynamically() -> void:
	var world := SimHelpers.create_test_world()
	var m := world.map
	world.add_building("power", 0, 6, 4, true)
	var path := world.pathfinder.find_path(m.idx(4, 5), m.idx(10, 5), &"track")
	for i in path:
		check_equal(m.building_at[i], 0, "Pfad meidet Gebäude")
	check_equal(path[path.size() - 1], m.idx(10, 5), "Ziel")
