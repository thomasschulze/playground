extends TestCase


func test_api_exposes_contract_surface() -> void:
	var sim := Sim.create_world(MissionDefs.mission_by_id(1), { Sim.OPT_DIFFICULTY: "normal" })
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
	var sim := Sim.create_world(MissionDefs.mission_by_id(1), { Sim.OPT_DIFFICULTY: "normal" })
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


func test_sim_view_is_read_only_and_api_adds_control() -> void:
	var world := SimHelpers.create_test_world()
	var view := SimView.new(world)
	for m in ["step", "issue", "drain_events"]:
		check(not view.has_method(m), "SimView hat kein %s" % m)
	for m in ["get_entity", "pick", "units_in_rect", "can_place", "build_options", "can_deploy", "can_attack", "can_enter",
			"are_enemies", "base_center", "is_visible", "is_explored"]:
		check(view.has_method(m), "SimView bietet %s" % m)
	var api := SimulationApi.new(world)
	check(api is SimView, "SimulationApi ist eine SimView")
	for m in ["step", "issue", "drain_events"]:
		check(api.has_method(m), "SimulationApi bietet %s" % m)
	var t := view.tick
	api.step()
	check_equal(view.tick, t + 1, "dieselbe Welt: die SimView sieht den Schritt der Api")
	check_equal(SimulationApi.OWNER_ANY, SimView.OWNER_ANY, "OWNER_ANY ist vererbt")


func test_are_enemies_and_units_in_rect_owner_filter() -> void:
	var world := SimHelpers.create_test_world()
	var view := SimView.new(world)
	var a := world.add_unit("tank", 0, 4.5, 4.5)
	world.add_unit("tank", 1, 5.5, 4.5)
	check(not view.are_enemies(0, 0), "gleicher Besitzer")
	check(view.are_enemies(0, 1), "andere Bündnisse")
	check(view.are_enemies(0, Const.NEUTRAL), "neutral ist feindlich")
	check_equal(view.units_in_rect(0, 0, 10, 10).size(), 2, "alle Besitzer")
	var own := view.units_in_rect(0, 0, 10, 10, 0)
	check_equal(own.size(), 1, "nur Besitzer 0")
	check(own[0] == a, "die eigene Einheit")


func test_create_world_warns_only_known_option_keys() -> void:
	check(Sim.OPT_DIFFICULTY == "difficulty" and Sim.OPT_AI_FOR_HUMAN == "aiForHuman", "Schlüssel wertgleich zum Vertrag")
	var sim := Sim.create_world(MissionDefs.mission_by_id(1), { Sim.OPT_DIFFICULTY: "hard", Sim.OPT_AI_FOR_HUMAN: false })
	check(sim.players.size() >= 2, "Welt erzeugt")
