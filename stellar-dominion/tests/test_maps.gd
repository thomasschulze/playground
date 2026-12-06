extends TestCase
## Karten-Hashes aller 8 Missionen müssen exakt den Golden-Hashes der JS-Sim entsprechen.


func _golden(n: int) -> Dictionary:
	return JSON.parse_string(FileAccess.get_file_as_string("res://tests/golden/mission_%d.json" % n))


func test_map_hashes_match_js() -> void:
	for n in range(1, 9):
		var def := MissionDefs.mission_by_id(n)
		var map := MapFactory.build_map(def)
		var got := GoldenUtil.map_hashes(map)
		var want: Dictionary = _golden(n)["map"]
		for key: String in want:
			check_equal(got[key], want[key], "Karte M%d: %s-Hash" % [n, key])


func test_maps_connected() -> void:
	for n in range(1, 9):
		var def := MissionDefs.mission_by_id(n)
		var map := MapFactory.build_map(def)
		var pf := Pathfinder.new(map)
		var labels := pf.label_components(&"track")
		var base := labels[map.idx(map.zones[0]["x"], map.zones[0]["y"])]
		check(base > 0, "Spielerzone M%d passierbar" % n)
		for z in map.zones:
			check_equal(labels[map.idx(z["x"], z["y"])], base, "M%d: Zone erreichbar" % n)
		check_equal(map.zones.size(), 1 + (def["enemies"] as Array).size(), "M%d Zonenzahl" % n)
		check(map.decor.size() > 10, "M%d Decor" % n)
