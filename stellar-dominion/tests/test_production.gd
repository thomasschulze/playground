extends TestCase


func _opt(world: SimWorld, item: String) -> BuildOption:
	for o in world.build_options(0):
		if o.item == item:
			return o
	return null


func test_structure_production_and_placement() -> void:
	var world := SimHelpers.create_test_world(1000.0)
	world.add_building("cyard", 0, 4, 4, true)
	check(not world.issue(0, { "type": "build", "item": "barracks" }), "Kaserne braucht Strom")
	check(world.issue(0, { "type": "build", "item": "power" }), "Kraftwerk")
	check(not world.issue(0, { "type": "build", "item": "power" }), "nur ein Gebäude gleichzeitig")
	SimHelpers.run(world, 10.5)
	check(_opt(world, "power").ready, "Kraftwerk fertig")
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
	check_equal(_opt(world, "infantry").queued, 4, "Warteschlange 4")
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
	if _opt(world, "infantry").queued == 0:
		check(absf(world.players[0].credits - before) < 1.0, "volle Erstattung")


func test_insufficient_funds_pauses() -> void:
	var world := SimHelpers.create_test_world(50.0)
	world.add_building("cyard", 0, 4, 4, true)
	world.issue(0, { "type": "build", "item": "power" })
	SimHelpers.run(world, 15)
	var opt := _opt(world, "power")
	check(opt.paused and not opt.ready, "pausiert")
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
	check_equal(tank.prerequisites_met, false, "Voraussetzungen")
	check_equal(tank.missing, ["factory"], "fehlend")
	check_equal(tank.can_queue, false, "nicht baubar")
	check_equal(tank.blocked_by, &"prerequisites", "Grund")
	check_equal(_opt(world, "power").can_queue, true, "Kraftwerk baubar")
	check_equal(_opt(world, "power").blocked_by, &"", "kein Grund")
	world.issue(0, { "type": "build", "item": "power" })
	check_equal(_opt(world, "power").prerequisites_met, true, "Voraussetzungen erfüllt")
	check_equal(_opt(world, "power").can_queue, false, "läuft schon")
	check_equal(_opt(world, "power").blocked_by, &"structureInProgress", "Grund Bau läuft")


func test_build_option_is_typed_snapshot() -> void:
	var world := SimHelpers.create_test_world(1000.0)
	world.add_building("cyard", 0, 4, 4, true)
	var power := _opt(world, "power")
	check(power is BuildOption, "typisierte Option")
	check_equal(power.item, "power", "item")
	check_equal(power.category, Protocol.Category.STRUCTURE, "Kategorie")
	check(power.is_structure(), "Strukturspalte")
	check_equal(power.display_name, BuildingDefs.BUILDINGS["power"]["name"], "Anzeigename")
	check_equal(power.cost, int(BuildingDefs.BUILDINGS["power"]["cost"]), "Kosten")
	check(power.prerequisites_met and power.missing.is_empty() and power.can_queue, "baubar")
	check_equal(power.blocked_by, &"", "nicht blockiert")
	check(not power.is_queued() and not power.ready and not power.paused, "nichts in der Schlange")
	world.issue(0, { "type": "build", "item": "power" })
	var running := _opt(world, "power")
	check(running.is_queued(), "eingereiht")
	check(running != power and not power.is_queued(), "Momentaufnahme: alte Option bleibt unverändert")
	var tank := _opt(world, "tank")
	check(not tank.is_structure(), "Einheit")
	check_equal(tank.category, Protocol.Category.VEHICLE, "Fahrzeugkategorie")
	check_equal(tank.blocked_by, Protocol.BlockedBy.PREREQUISITES, "Voraussetzungen fehlen")


func test_build_options_carry_description_and_power_from_the_definitions() -> void:
	var world := SimHelpers.create_test_world(1000.0)
	world.add_building("cyard", 0, 4, 4, true)
	var seen := 0
	for o in world.build_options(0):
		var def := ProductionSystem.item_def(o.item)
		check_equal(o.description, String(def.get("desc", "")), "%s: Beschreibung aus der Definition" % o.item)
		check_equal(o.power, int(def.get("power", 0)), "%s: Energie aus der Definition" % o.item)
		seen += 1
	check(seen > 0, "Optionen vorhanden")
	check(_opt(world, "power").power > 0 and _opt(world, "power").description != "", "Kraftwerk erzeugt Energie und hat eine Beschreibung")
	check_equal(_opt(world, "infantry").power, 0, "Einheiten haben keine Energiebilanz")
