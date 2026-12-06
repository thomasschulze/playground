extends TestCase
## Port von test/orderResolver.test.js. Die Regelabfragen der Sim (can_attack/can_enter/can_deploy) werden durch eine
## Ableitung von SimView überschrieben, so wie das JS-Original eine Attrappe der Sim-API benutzt.


class FakeApi:
	extends SimView
	var attackable: Callable = func(_u: int, _t: int) -> bool: return true
	var deployable := true
	var enterable: Callable = func(_u: int, _t: int) -> bool: return true

	func can_attack(unit_id: int, target_id: int) -> bool:
		return bool(attackable.call(unit_id, target_id))

	func can_deploy(_unit_id: int) -> bool:
		return deployable

	func can_enter(unit_id: int, target_id: int) -> bool:
		return bool(enterable.call(unit_id, target_id))


func _fake(world: SimWorld) -> FakeApi:
	return FakeApi.new(world)


func _world() -> SimWorld:
	var world := SimHelpers.create_test_world(10000.0, 20, 20)
	world.map.resource[5 * 20 + 5] = 300
	return world


func _units(list: Array) -> Array[Unit]:
	var out: Array[Unit] = []
	for u in list:
		out.append(u as Unit)
	return out


func test_attack_cursor_follows_sim_rule() -> void:
	var world := _world()
	var tank := world.add_unit("tank", 0, 1.5, 1.5)
	var gunship := world.add_unit("gunship", 1, 12.5, 12.5)
	var api := _fake(world)
	api.attackable = func(_u: int, _t: int) -> bool: return false
	var o := OrderResolver.resolve_order(api, 0, _units([tank]), gunship, Vector2(3, 3))
	check_equal(o.cursor, UiCursors.Kind.NOPE, "kein Angriff laut Sim")
	check_equal(o.commands.size(), 0, "keine Befehle")
	api.attackable = func(u: int, t: int) -> bool: return u == tank.id and t == gunship.id
	o = OrderResolver.resolve_order(api, 0, _units([tank]), gunship, Vector2(3, 3))
	check_equal(o.cursor, UiCursors.Kind.ATTACK, "Angriff laut Sim")
	check_equal(o.commands, [{ "type": &"attack", "ids": [tank.id], "targetId": gunship.id }], "Befehl")
	check_equal(o.ack, ContextOrder.Ack.ATTACK, "Bestätigung")


func test_context_orders() -> void:
	var world := _world()
	var api := _fake(world)
	var harv := world.add_unit("harvester", 0, 2.5, 2.5)
	var refinery := world.add_building("refinery", 0, 8, 8, true)
	check_equal(OrderResolver.resolve_order(api, 0, _units([harv]), null, Vector2(5.5, 5.5)).cursor, UiCursors.Kind.HARVEST, "Ernten")
	check_equal(OrderResolver.resolve_order(api, 0, _units([harv]), refinery, Vector2(9, 9)).commands[0]["type"], &"enter", "Andocken")
	check_equal(OrderResolver.resolve_order(api, 0, _units([harv]), null, Vector2(8, 8)).commands[0]["type"], &"move", "Bewegen")
	var mcv := world.add_unit("mcv", 0, 3.5, 3.5)
	check_equal(OrderResolver.resolve_order(api, 0, _units([mcv]), mcv, Vector2(3, 3)).commands, [{ "type": &"deploy", "id": mcv.id }], "Entfalten")
	api.deployable = false
	check_equal(OrderResolver.resolve_order(api, 0, _units([mcv]), mcv, Vector2(3, 3)).cursor, UiCursors.Kind.NOPE, "Entfalten unmöglich")
	api.deployable = true
	var eng := world.add_unit("engineer", 0, 4.5, 4.5)
	var enemy_power := world.add_building("power", 1, 12, 12, true)
	check_equal(OrderResolver.resolve_order(api, 0, _units([eng]), enemy_power, Vector2(12, 12)).cursor, UiCursors.Kind.ENTER, "Erobern")
	check(OrderResolver.resolve_order(api, 0, _units([]), enemy_power, Vector2(12, 12)).select == enemy_power, "ohne Auswahl wird gewählt")
	check_equal(OrderResolver.resolve_order(api, 0, _units([harv]), null, Vector2(-1, 2)).cursor, UiCursors.Kind.NOPE, "außerhalb der Karte")
	var tank := world.add_unit("tank", 0, 6.5, 6.5)
	check_equal(OrderResolver.resolve_attack_move(api, 0, _units([tank]), null, Vector2(4, 4)).commands[0]["type"], &"attackMove", "Angriffsbewegung")
	check_equal(OrderResolver.resolve_attack_move(api, 0, _units([]), null, Vector2(4, 4)).cursor, UiCursors.Kind.NOPE, "Angriffsbewegung ohne Einheiten")
	check_equal(OrderResolver.resolve_attack_move(api, 0, _units([tank]), null, Vector2(40, 4)).cursor, UiCursors.Kind.NOPE, "Angriffsbewegung außerhalb")


func test_resource_needs_exploration() -> void:
	var world := _world()
	var harv := world.add_unit("harvester", 0, 2.5, 2.5)
	var api := _fake(world)
	world.players[0].fog.explored.fill(0)
	check_equal(OrderResolver.resolve_order(api, 0, _units([harv]), null, Vector2(5.5, 5.5)).cursor, UiCursors.Kind.MOVE, "unerkundete Kristalle: nur Bewegen")


func test_enter_cursor_follows_sim_rule() -> void:
	var world := _world()
	var api := _fake(world)
	var tank := world.add_unit("tank", 0, 1.5, 1.5)
	var own_pad := world.add_building("repairpad", 0, 8, 8, true)
	api.enterable = func(_u: int, _t: int) -> bool: return false
	var o := OrderResolver.resolve_order(api, 0, _units([tank]), own_pad, Vector2(9, 9))
	check_equal(o.cursor, UiCursors.Kind.SELECT, "kein Betreten laut Sim")
	check(o.select == own_pad, "wählt das Gebäude")
	api.enterable = func(u: int, t: int) -> bool: return u == tank.id and t == own_pad.id
	o = OrderResolver.resolve_order(api, 0, _units([tank]), own_pad, Vector2(9, 9))
	check_equal(o.commands, [{ "type": &"enter", "ids": [tank.id], "targetId": own_pad.id }], "Betreten laut Sim")
	var eng := world.add_unit("engineer", 0, 4.5, 4.5)
	api.enterable = func(_u: int, _t: int) -> bool: return false
	api.attackable = func(_u: int, _t: int) -> bool: return false
	o = OrderResolver.resolve_order(api, 0, _units([eng]), world.add_building("power", 1, 12, 12, true), Vector2(12, 12))
	check_equal(o.cursor, UiCursors.Kind.NOPE, "Techniker darf nicht erobern: nope")


func test_allied_and_own_selection() -> void:
	var world := _world()
	var api := _fake(world)
	var tank := world.add_unit("tank", 0, 1.5, 1.5)
	var other := world.add_unit("tank", 0, 3.5, 1.5)
	var o := OrderResolver.resolve_order(api, 0, _units([tank]), other, Vector2(3, 1))
	check_equal(o.cursor, UiCursors.Kind.SELECT, "eigene Einheit anklicken wählt sie")
	check(o.select == other, "ausgewählte Einheit")
	check(o.commands.is_empty(), "kein Befehl")
