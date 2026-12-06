extends TestCase


func test_api_exposes_contract_surface() -> void:
	var sim := Sim.create_world(MissionDefs.mission_by_id(1), { "difficulty": "normal" })
	for prop in ["tick", "time", "map", "players", "units", "buildings", "projectiles", "mission", "stats"]:
		check(prop in sim, prop)
	for m in ["step", "issue", "drain_events", "get_entity", "pick", "units_in_rect", "can_place", "build_options",
			"can_deploy", "can_attack", "can_enter", "are_enemies", "base_center", "is_visible", "is_explored"]:
		check(sim.has_method(m), m)
	for hidden in ["emit", "despawn", "destroy", "add_unit", "add_building", "commands", "production", "rng", "harvesting"]:
		check(not (hidden in sim) and not sim.has_method(hidden), "intern verborgen: %s" % hidden)
	var t := sim.tick
	sim.step()
	check_equal(sim.tick, t + 1, "Getter sind live")


func test_fog_queries_accept_fractions() -> void:
	var sim := Sim.create_world(MissionDefs.mission_by_id(1), { "difficulty": "normal" })
	for i in 60 * 14:
		sim.step()
	var mcv: Unit = null
	for u in sim.units:
		if u.owner == 0 and u.type == "mcv":
			mcv = u
	check(mcv != null, "MCV abgesetzt")
	check(sim.is_visible(0, mcv.x, mcv.y), "sichtbar")
	check(sim.is_explored(0, mcv.x + 0.3, mcv.y - 0.2), "erkundet")
	check(not sim.is_visible(0, -3.5, 2.0), "außerhalb der Karte")


func test_can_attack_rules() -> void:
	var world := SimHelpers.create_test_world()
	var sim := SimulationApi.new(world)
	var tank := world.add_unit("tank", 0, 4.5, 4.5)
	var rocketeer := world.add_unit("rocketeer", 0, 5.5, 4.5)
	var harvester := world.add_unit("harvester", 0, 6.5, 4.5)
	var gunship := world.add_unit("gunship", 1, 8.5, 8.5)
	var dropship := world.add_unit("dropship", 1, 9.5, 9.5)
	var enemy_tank := world.add_unit("tank", 1, 10.5, 4.5)
	check(sim.can_attack(tank.id, enemy_tank.id), "Panzer gegen Panzer")
	check(not sim.can_attack(tank.id, gunship.id), "Kanone trifft keine Flieger")
	check(sim.can_attack(rocketeer.id, gunship.id), "Raketen treffen Flieger")
	check(not sim.can_attack(rocketeer.id, dropship.id), "Landungsschiff nicht angreifbar")
	check(not sim.can_attack(harvester.id, enemy_tank.id), "unbewaffnet")
