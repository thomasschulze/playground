extends TestCase


func _has(events: Array[Dictionary], type: StringName) -> bool:
	for e in events:
		if e["type"] == type:
			return true
	return false


func test_harvester_mines_and_delivers() -> void:
	var world := SimHelpers.create_test_world(0.0)
	var map := world.map
	for y in range(14, 18):
		for x in range(14, 18):
			map.resource[map.idx(x, y)] = 800
	world.add_building("cyard", 0, 2, 2, true)
	var ref := world.add_building("refinery", 0, 8, 8, false)
	SimHelpers.run(world, 2)
	var harv: Unit = null
	for u in world.units:
		if u.type == "harvester":
			harv = u
	check(harv != null, "freier Harvester")
	SimHelpers.run(world, 90)
	check(world.stats[0]["harvested"] >= 700.0, "geerntet %s" % world.stats[0]["harvested"])
	check(world.players[0].credits >= 700.0, "Credits")
	check(_has(world.drain_events(), Protocol.Event.HARVEST_UNLOADED), "harvestUnloaded")
	check(harv != null and (ref.docked == 0 or ref.docked == harv.id), "Dock-Zustand")


func test_credits_capped_by_storage() -> void:
	var world := SimHelpers.create_test_world(0.0)
	var map := world.map
	for y in range(12, 16):
		for x in range(12, 16):
			map.resource[map.idx(x, y)] = 1000
	world.add_building("refinery", 0, 8, 8, false)
	SimHelpers.run(world, 2)
	world.players[0].credits = 1990.0
	SimHelpers.run(world, 90)
	check(world.players[0].credits <= 2000.5, "Speichergrenze")
	check(_has(world.drain_events(), Protocol.Event.SILOS_NEEDED), "silosNeeded")


func test_tanks_destroy_infantry_and_buildings() -> void:
	var world := SimHelpers.create_test_world()
	var tank := world.add_unit("tank", 0, 5.5, 5.5)
	var inf := world.add_unit("infantry", 1, 8.5, 5.5)
	SimHelpers.run(world, 1)
	check_equal(tank.target_id, inf.id, "Ziel automatisch erfasst")
	SimHelpers.run(world, 30)
	check(inf.dead, "Infanterie zerstört")
	var b := world.add_building("power", 1, 12, 4, true)
	world.issue(0, { "type": "attack", "ids": [tank.id], "targetId": b.id })
	SimHelpers.run(world, 60)
	check(b.dead, "Gebäude zerstört")
	var types := SimHelpers.event_types(world.drain_events())
	for t in ["weaponFired", "weaponImpacted", "unitDied", "buildingDestroyed", "exploded"]:
		check(types.has(t), t)
	check_equal(world.stats[0]["unitsKilled"], 1, "unitsKilled")
	check_equal(world.stats[0]["buildingsKilled"], 1, "buildingsKilled")


func test_squad_shrinks_and_air_ignores_cannons() -> void:
	var world := SimHelpers.create_test_world()
	var inf := world.add_unit("infantry", 1, 10.5, 10.5)
	inf.hp = 60.0
	world.combat.update(0.0)
	world.add_unit("tank", 0, 10.5, 12.5)
	SimHelpers.run(world, 3)
	check(inf.dead or inf.squad < 3, "Trupp schrumpft")
	var gun := world.add_unit("gunship", 1, 20.5, 20.5)
	var tank2 := world.add_unit("tank", 0, 20.5, 22.5)
	SimHelpers.run(world, 3)
	check(tank2.target_id != gun.id, "Kanone trifft keine Flieger")


func test_turrets_defend() -> void:
	var world := SimHelpers.create_test_world()
	world.add_building("power", 0, 2, 2, true)
	var turret := world.add_building("turret", 0, 6, 6, true)
	var scout := world.add_unit("scout", 1, 9.5, 6.5)
	SimHelpers.run(world, 15)
	check(scout.dead, "Turm zerstört Späher")
	check(turret.hp > 0.0, "Turm lebt")


func test_engineer_captures_and_sabotages() -> void:
	var world := SimHelpers.create_test_world()
	var b1 := world.add_building("barracks", 1, 10, 10, true)
	b1.hp = b1.max_hp * 0.3
	var eng := world.add_unit("engineer", 0, 6.5, 10.5)
	world.issue(0, { "type": "enter", "ids": [eng.id], "targetId": b1.id })
	SimHelpers.run(world, 15)
	check_equal(b1.owner, 0, "erobert")
	check(eng.dead, "Ingenieur verbraucht")
	var captured := false
	for e in world.drain_events():
		if e["type"] == Protocol.Event.CAPTURED and e["owner"] == 0 and e["previousOwner"] == 1:
			captured = true
	check(captured, "captured-Ereignis")
	var b2 := world.add_building("power", 1, 20, 10, true)
	var eng2 := world.add_unit("engineer", 0, 16.5, 10.5)
	world.issue(0, { "type": "attack", "ids": [eng2.id], "targetId": b2.id })
	SimHelpers.run(world, 15)
	check_equal(b2.owner, 1, "gesunde Gebäude bleiben")
	check(b2.hp < b2.max_hp * 0.75, "sabotiert")


func test_mcv_deploys_and_fails_on_bad_ground() -> void:
	var world := SimHelpers.create_test_world()
	var mcv := world.add_unit("mcv", 0, 10.5, 10.5)
	check(world.can_deploy(mcv.id), "kann entfalten")
	check(world.issue(0, { "type": "deploy", "id": mcv.id }), "Befehl angenommen")
	SimHelpers.run(world, 2)
	var cy: Building = null
	for b in world.buildings:
		if b.type == "cyard":
			cy = b
	check(cy != null and cy.owner == 0 and cy.tx == 9 and cy.ty == 9 and cy.complete(), "Bauhof an (9,9)")
	check(mcv.dead, "MCV verbraucht")
	var mcv2 := world.add_unit("mcv", 0, 20.5, 20.5)
	world.map.terrain[world.map.idx(21, 21)] = TerrainDefs.LIQUID
	check(not world.can_deploy(mcv2.id), "nicht auf Flüssigkeit")
	check(not world.issue(0, { "type": "deploy", "id": mcv2.id }), "Befehl abgelehnt")
	check(_has(world.drain_events(), Protocol.Event.DEPLOY_FAILED), "deployFailed")


func test_group_move_spreads_over_distinct_tiles() -> void:
	var world := SimHelpers.create_test_world()
	var ids: Array = []
	for i in 9:
		ids.append(world.add_unit("tank", 0, 3.5 + (i % 3), 3.5 + (i / 3)).id)
	world.issue(0, { "type": "move", "ids": ids, "x": 20.5, "y": 20.5 })
	SimHelpers.run(world, 30)
	var tiles := {}
	for id: int in ids:
		var u := world.get_entity(id) as Unit
		tiles[u.tile] = true
		check(Geometry.distance(u.x, u.y, 20.5, 20.5) < 4.0, "Ziel erreicht")
		check(u.order == null, "Befehl erledigt")
	check_equal(tiles.size(), 9, "9 verschiedene Felder")


func test_repair_pad_heals() -> void:
	var world := SimHelpers.create_test_world()
	world.add_building("power", 0, 2, 2, true)
	var pad := world.add_building("repairpad", 0, 10, 10, true)
	var tank := world.add_unit("tank", 0, 5.5, 10.5)
	tank.hp = 100.0
	world.issue(0, { "type": "enter", "ids": [tank.id], "targetId": pad.id })
	SimHelpers.run(world, 20)
	check(tank.hp > 300.0, "geheilt auf %s" % tank.hp)


func test_repair_order_dropped_when_pad_captured() -> void:
	var world := SimHelpers.create_test_world()
	world.add_building("power", 0, 2, 2, true)
	var pad := world.add_building("repairpad", 0, 20, 20, true)
	var tank := world.add_unit("tank", 0, 5.5, 20.5)
	tank.hp = 100.0
	world.issue(0, { "type": "enter", "ids": [tank.id], "targetId": pad.id })
	SimHelpers.run(world, 1)
	check(tank.order != null and tank.order.type == &"enter", "fährt zur Reparaturstation")
	pad.owner = 1
	SimHelpers.run(world, 0.5)
	check(tank.order == null, "Befehl verworfen, sobald die Station feindlich ist")


func test_dropship_unloads_cargo() -> void:
	var world := SimHelpers.create_test_world()
	world.dropships.launch(0, 16.0, 16.0, ["tank", "infantry"])
	check_equal(world.dropships.pending_cargo(0), 2, "Fracht an Bord")
	SimHelpers.run(world, 25)
	check_equal(world.dropships.pending_cargo(0), 0, "Fracht entladen")
	var n := 0
	for u in world.units:
		if u.owner == 0 and u.type != "dropship":
			n += 1
	check_equal(n, 2, "zwei Einheiten abgesetzt")
	var types := SimHelpers.event_types(world.drain_events())
	for t in ["dropshipArrived", "dropshipLanded", "dropshipDeparted", "unitSpawned"]:
		check(types.has(t), t)


func test_fog_reveals_around_own_units_only() -> void:
	var world := SimHelpers.create_test_world()
	for p in world.players:
		p.fog.explored.fill(0)
	world.add_unit("scout", 0, 5.5, 5.5)
	world.fog.recompute()
	check(world.is_visible(0, 5.0, 5.0), "Mitte sichtbar")
	check(world.is_visible(0, 9.0, 5.0), "Sichtweite")
	check(not world.is_visible(0, 25.0, 25.0), "fern verborgen")
	check(not world.is_visible(1, 5.0, 5.0), "Gegner sieht nichts")
	check(world.players[0].fog.version > 0, "Nebel-Version erhöht")
