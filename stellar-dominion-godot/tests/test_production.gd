extends TestCase


func _opt(world: SimWorld, item: String) -> Dictionary:
	for o in world.build_options(0):
		if o["item"] == item:
			return o
	return {}


func test_structure_production_and_placement() -> void:
	var world := SimHelpers.create_test_world(1000.0)
	world.add_building("cyard", 0, 4, 4, true)
	check(not world.issue(0, { "type": "build", "item": "barracks" }), "Kaserne braucht Strom")
	check(world.issue(0, { "type": "build", "item": "power" }), "Kraftwerk")
	check(not world.issue(0, { "type": "build", "item": "power" }), "nur ein Gebäude gleichzeitig")
	SimHelpers.run(world, 10.5)
	check(_opt(world, "power")["ready"], "Kraftwerk fertig")
	check_equal(roundi(world.players[0].credits), 700, "Kosten bezahlt")
	check(not world.can_place(0, "power", 20, 20), "zu weit von der Basis")
	check(not world.can_place(0, "power", 5, 5), "überlappt Bauhof")
	check(world.can_place(0, "power", 8, 4), "freier Platz")
	check(world.issue(0, { "type": "place", "item": "power", "tx": 8, "ty": 4 }), "platzieren")
	var types := SimHelpers.event_types(world.drain_events())
	check(types.has("productionCompleted") and types.has("buildingPlaced"), "Ereignisse")
	var b: Building = null
	for x in world.buildings:
		if x.type == "power":
			b = x
	check(b != null and b.build_progress < 1.0, "im Bau")
	SimHelpers.run(world, 2)
	check_equal(b.build_progress, 1.0, "fertig gebaut")
	var done := false
	for e in world.drain_events():
		if e["type"] == Protocol.Event.BUILDING_COMPLETED and e["entityType"] == "power":
			done = true
	check(done, "buildingCompleted")
	check(world.players[0].power_produced >= 100.0, "Strom")


func test_unit_queue_power_slowdown_and_cancel() -> void:
	var world := SimHelpers.create_test_world(2000.0)
	world.add_building("cyard", 0, 4, 4, true)
	world.add_building("barracks", 0, 9, 4, true)
	for i in 5:
		check(world.issue(0, { "type": "build", "item": "infantry" }), "Warteschlange %d" % i)
	check(not world.issue(0, { "type": "build", "item": "infantry" }), "Limit 5")
	SimHelpers.run(world, 3)
	var spent := 2000.0 - world.players[0].credits
	check(spent > 10.0 and spent < 60.0, "ohne Strom gebremst (%s)" % spent)
	world.issue(0, { "type": "cancel", "item": "infantry" })
	check_equal(_opt(world, "infantry")["queued"], 4, "Warteschlange 4")
	world.add_building("power", 0, 4, 9, true)
	SimHelpers.run(world, 30)
	var n := 0
	for u in world.units:
		if u.type == "infantry" and u.owner == 0:
			n += 1
	check(n >= 3, "Infanterie produziert (%d)" % n)
	var before := world.players[0].credits
	world.issue(0, { "type": "build", "item": "infantry" })
	SimHelpers.run(world, 2)
	world.issue(0, { "type": "cancel", "item": "infantry" })
	if _opt(world, "infantry")["queued"] == 0:
		check(absf(world.players[0].credits - before) < 1.0, "volle Erstattung")


func test_insufficient_funds_pauses() -> void:
	var world := SimHelpers.create_test_world(50.0)
	world.add_building("cyard", 0, 4, 4, true)
	world.issue(0, { "type": "build", "item": "power" })
	SimHelpers.run(world, 15)
	var opt := _opt(world, "power")
	check(opt["paused"] and not opt["ready"], "pausiert")
	check(SimHelpers.event_types(world.drain_events()).has("insufficientFunds"), "insufficientFunds")


func test_sell_and_repair() -> void:
	var world := SimHelpers.create_test_world(0.0)
	var b := world.add_building("power", 0, 4, 4, true)
	b.hp = 250.0
	check(world.issue(0, { "type": "setRepair", "id": b.id, "enabled": true }), "Reparatur an")
	check(b.repairing, "repairing")
	world.issue(0, { "type": "setRepair", "id": b.id, "enabled": true })
	check(b.repairing, "idempotent")
	world.players[0].credits = 1000.0
	SimHelpers.run(world, 3)
	check(b.hp > 250.0, "repariert")
	check(world.players[0].credits < 1000.0, "Reparatur kostet")
	var cr := world.players[0].credits
	world.issue(0, { "type": "sell", "id": b.id })
	SimHelpers.run(world, 0.1)
	check_equal(world.buildings.size(), 0, "verkauft")
	check(world.players[0].credits > cr + 50.0, "Erlös")


func test_build_options_explain_blockers() -> void:
	var world := SimHelpers.create_test_world()
	world.add_building("cyard", 0, 4, 4, true)
	var tank := _opt(world, "tank")
	check_equal(tank["prerequisitesMet"], false, "Voraussetzungen")
	check_equal(tank["missing"], ["factory"], "fehlend")
	check_equal(tank["canQueue"], false, "nicht baubar")
	check_equal(tank["blockedBy"], &"prerequisites", "Grund")
	check_equal(_opt(world, "power")["canQueue"], true, "Kraftwerk baubar")
	check_equal(_opt(world, "power")["blockedBy"], null, "kein Grund")
	world.issue(0, { "type": "build", "item": "power" })
	check_equal(_opt(world, "power")["prerequisitesMet"], true, "Voraussetzungen erfüllt")
	check_equal(_opt(world, "power")["canQueue"], false, "läuft schon")
	check_equal(_opt(world, "power")["blockedBy"], &"structureInProgress", "Grund Bau läuft")
