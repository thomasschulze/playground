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


func test_entity_class_classifies_defs_without_instances() -> void:
	var units := UnitDefs.UNITS
	check(EntityClass.is_infantry(units["infantry"]) and EntityClass.is_infantry(units["engineer"]), "Fußtruppen")
	check(not EntityClass.is_infantry(units["tank"]) and EntityClass.is_vehicle(units["tank"]) and EntityClass.is_vehicle(units["scout"]), "Fahrzeuge")
	check(EntityClass.is_air(units["gunship"]) and EntityClass.is_air(units["dropship"]) and not EntityClass.is_air(units["tank"]), "Flieger")
	check(EntityClass.is_beast(units["beast"]) and not EntityClass.is_vehicle(units["beast"]) and not EntityClass.is_infantry(units["beast"]), "Bestie")
	check_equal(EntityClass.move_class(units["tank"]), EntityClass.MOVE_TRACK, "Bewegungsklasse")
	check(EntityClass.is_capturer(units["engineer"]) and not EntityClass.is_capturer(units["infantry"]), "Techniker erobert")
	check(EntityClass.is_harvester(units["harvester"]) and EntityClass.is_deployer(units["mcv"]) and EntityClass.is_dropship(units["dropship"]), "Sonderfälle")
	var buildings := BuildingDefs.BUILDINGS
	check(EntityClass.is_wall(buildings["wall"]) and not EntityClass.is_wall(buildings["power"]), "Mauer")
	check(EntityClass.is_radar(buildings["radar"]) and not EntityClass.is_radar(buildings["power"]), "Radar")
	check(EntityClass.is_repair_pad(buildings["repairpad"]) and EntityClass.is_walkable(buildings["repairpad"]), "Reparaturplattform")
	check(EntityClass.has_dock(buildings["refinery"]) and not EntityClass.has_dock(buildings["power"]), "Entladeplatz")
	check(EntityClass.is_base_anchor(buildings["cyard"]) and EntityClass.is_base_anchor(buildings["citadel"]) and not EntityClass.is_base_anchor(buildings["barracks"]), "Basisanker")
	var empty := {}
	check(not (EntityClass.is_air(empty) or EntityClass.is_infantry(empty) or EntityClass.is_vehicle(empty) or EntityClass.is_wall(empty)
		or EntityClass.is_radar(empty) or EntityClass.is_base_anchor(empty)), "leere Definition: alles false")
	check_equal(EntityClass.move_class(empty), &"", "leere Definition: keine Bewegungsklasse")
	for type: String in UnitDefs.UNITS:
		var u := Unit.new(10, type, 0, 1.5, 1.5)
		var def: Dictionary = UnitDefs.UNITS[type]
		check_equal(u.is_air, EntityClass.is_air(def), "air %s" % type)
		check_equal(u.is_infantry, EntityClass.is_infantry(def), "infantry %s" % type)
		check_equal(u.is_vehicle, EntityClass.is_vehicle(def), "vehicle %s" % type)
		check_equal(u.move_class, EntityClass.move_class(def), "move %s" % type)
		check_equal(u.is_beast, EntityClass.is_beast(def), "beast %s" % type)
		check_equal(u.is_dropship, EntityClass.is_dropship(def), "dropship %s" % type)
	for type: String in BuildingDefs.BUILDINGS:
		var b := Building.new(10, type, 0, 0, 0)
		var def: Dictionary = BuildingDefs.BUILDINGS[type]
		check_equal(b.is_repair_pad, EntityClass.is_repair_pad(def), "repairpad %s" % type)
