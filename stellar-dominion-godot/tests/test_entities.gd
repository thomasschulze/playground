extends TestCase
## Klassifikation und abgeleitete Flags von Einheiten und Gebäuden.


func test_building_flags_come_from_definition() -> void:
	var wall := Building.new(1, "wall", 0, 2, 2)
	check(wall.is_wall and not wall.is_walkable and not wall.is_dock and not wall.is_repair_pad, "Mauer")
	var refinery := Building.new(2, "refinery", 0, 6, 6)
	check(refinery.is_dock and not refinery.is_wall, "Raffinerie hat Entladeplatz")
	var pad := Building.new(3, "repairpad", 0, 10, 10)
	check(pad.is_repair_pad and pad.is_walkable and not pad.is_dock, "Reparaturplattform")
	for type: String in BuildingDefs.BUILDINGS:
		var b := Building.new(10, type, 0, 0, 0)
		var def: Dictionary = BuildingDefs.BUILDINGS[type]
		check_equal(b.is_wall, def.get("wall", false) == true, "wall %s" % type)
		check_equal(b.is_walkable, def.get("walkable", false) == true, "walkable %s" % type)
		check_equal(b.is_dock, def.has("dock"), "dock %s" % type)
		check(b.is_building, "Gebäude %s" % type)


func test_is_building_is_the_single_classification() -> void:
	var b := Building.new(1, "power", 0, 3, 3)
	var u := Unit.new(2, "tank", 0, 1.5, 1.5)
	check(b.is_building and not u.is_building, "Feld is_building")
	check_equal(b.kind, &"building", "kind abgeleitet (Gebäude)")
	check_equal(u.kind, &"unit", "kind abgeleitet (Einheit)")


func test_unit_flags_come_from_definition() -> void:
	var mcv := Unit.new(1, "mcv", 0, 4.5, 4.5)
	check(mcv.is_deployer and not mcv.is_harvester and not mcv.is_scripted, "MBF entfaltet")
	var harvester := Unit.new(2, "harvester", 0, 5.5, 5.5)
	check(harvester.is_harvester and not harvester.is_deployer, "Ernter")
	for type: String in UnitDefs.UNITS:
		var u := Unit.new(10, type, 0, 1.5, 1.5)
		var def: Dictionary = UnitDefs.UNITS[type]
		check_equal(u.is_deployer, def.get("special") == "deploy", "deploy %s" % type)
		check_equal(u.is_harvester, def.get("special") == "harvest", "harvest %s" % type)
		check_equal(u.is_scripted, def.get("scripted", false) == true, "scripted %s" % type)
		check(not u.is_building, "Einheit %s" % type)
