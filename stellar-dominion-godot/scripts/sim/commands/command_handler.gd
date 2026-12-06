class_name CommandHandler
extends RefCounted
## Prüft Spielerbefehle (Protocol.Command) und reicht sie an die Systeme weiter.
## Wird von der Mensch-UI und den KI-Controllern identisch benutzt.

var world: SimWorld


func _init(w: SimWorld) -> void:
	world = w


## Gibt zurück, ob der Befehl angenommen wurde.
func issue(player: int, cmd: Dictionary) -> bool:
	if cmd.is_empty() or player < 0 or player >= world.players.size() or world.players[player].defeated:
		return false
	if world.mission != null and world.mission.status != Protocol.MissionStatus.RUNNING and player == 0:
		return false
	var t := StringName(cmd.get("type", ""))
	match t:
		Protocol.Command.MOVE: return _move(player, cmd, Orders.MOVE)
		Protocol.Command.ATTACK_MOVE: return _move(player, cmd, Orders.ATTACK_MOVE)
		Protocol.Command.ATTACK: return _attack(player, cmd)
		Protocol.Command.STOP: return _stop(player, cmd)
		Protocol.Command.HARVEST: return _harvest(player, cmd)
		Protocol.Command.ENTER: return _enter(player, cmd)
		Protocol.Command.DEPLOY: return world.deployment.deploy(player, int(cmd["id"]))
		Protocol.Command.BUILD: return world.production.queue(player, cmd["item"])
		Protocol.Command.CANCEL: return world.production.cancel(player, cmd["item"])
		Protocol.Command.PLACE: return world.production.place(player, cmd["item"], int(cmd["tx"]), int(cmd["ty"])) != null
		Protocol.Command.SELL: return _sell(player, int(cmd["id"]))
		Protocol.Command.SET_REPAIR: return _set_repair(player, int(cmd["id"]), bool(cmd["enabled"]))
	return false


## Lebende, steuerbare Einheiten des Spielers unter den Ids.
func own_units(player: int, ids: Array) -> Array[Unit]:
	var out: Array[Unit] = []
	for id in ids:
		var e := world.get_entity(int(id))
		if e != null and not e.is_building and not e.dead and e.owner == player and not (e as Unit).is_scripted:
			out.append(e as Unit)
	return out


func _move(player: int, cmd: Dictionary, order_type: StringName) -> bool:
	var units := own_units(player, cmd["ids"])
	if units.is_empty():
		return false
	_assign_group_destinations(units, float(cmd["x"]), float(cmd["y"]), order_type)
	return true


## Verteilt eine Gruppe auf verschiedene freie Felder rund um das Ziel.
func _assign_group_destinations(units: Array[Unit], x: float, y: float, order_type: StringName) -> void:
	var map := world.map
	var pf := world.pathfinder
	var gx := maxi(0, mini(map.w - 1, floori(x)))
	var gy := maxi(0, mini(map.h - 1, floori(y)))
	var ground: Array[Unit] = []
	var air: Array[Unit] = []
	for u in units:
		if u.is_air:
			air.append(u)
		else:
			ground.append(u)
	var rr := ceili(sqrt(float(ground.size()))) + 3
	var cand_i: Array[int] = []
	var cand_d: Array[int] = []
	# Kandidaten nach Abstand, bei Gleichstand in Erzeugungsreihenfolge (zeilenweise): stabil wie in JS
	var buckets: Dictionary = {}
	for oy in range(-rr, rr + 1):
		for ox in range(-rr, rr + 1):
			var tx := gx + ox
			var ty := gy + oy
			if map.in_bounds(tx, ty):
				var d := ox * ox + oy * oy
				if not buckets.has(d):
					buckets[d] = []
				(buckets[d] as Array).append(map.idx(tx, ty))
	var keys: Array = buckets.keys()
	keys.sort()
	for d: int in keys:
		for i: int in buckets[d]:
			cand_i.append(i)
			cand_d.append(d)
	var taken := {}
	var group := {}
	for u in units:
		group[u.id] = true
	# nach Abstand zum Ziel sortieren, stabil
	var decorated: Array = []
	for k in ground.size():
		var u := ground[k]
		var dx := u.x - x
		var dy := u.y - y
		decorated.append([sqrt(dx * dx + dy * dy), k, u])
	decorated.sort_custom(func(a: Array, b: Array) -> bool: return a[0] < b[0] or (a[0] == b[0] and a[1] < b[1]))
	for entry: Array in decorated:
		var u: Unit = entry[2]
		var comp := pf.component_of(u.move_class, u.tile if u.tile >= 0 else map.tile_index_at(u.x, u.y))
		var chosen := -1
		for ci in cand_i:
			if taken.has(ci) or not map.is_passable(ci, u.move_class):
				continue
			if comp != 0 and pf.component_of(u.move_class, ci) != comp:
				continue
			var occ := map.unit_at[ci]
			if occ != 0 and not group.has(occ):
				var o := world.get_entity(occ)
				if o != null and (o.is_building or (o as Unit).nav == null):
					continue
			chosen = ci
			break
		if chosen < 0:
			chosen = map.idx(gx, gy)
		taken[chosen] = true
		var c := map.tile_center(chosen)
		u.order = Order.new(order_type, c.x, c.y)
		u.target_id = 0
		Navigation.set_destination(world, u, chosen)
	for k in air.size():
		var u := air[k]
		var a := float(k) * 2.4
		var r := 0.0 if k == 0 else 0.6 + 0.25 * float(k)
		var ax := x + cos(a) * r
		var ay := y + sin(a) * r
		u.order = Order.new(order_type, ax, ay)
		u.target_id = 0
		Navigation.set_air_destination(u, ax, ay)


func _attack(player: int, cmd: Dictionary) -> bool:
	var target := world.get_entity(int(cmd["targetId"]))
	var units := own_units(player, cmd["ids"])
	if target == null or target.dead or units.is_empty():
		return false
	if not world.are_enemies(player, target.owner):
		if target.is_building:
			return _enter(player, { "ids": cmd["ids"], "targetId": target.id })
		_assign_group_destinations(units, target.x, target.y, Orders.MOVE)
		return true
	var movers: Array[Unit] = []
	for u in units:
		if Entering.enter_action(world, u, target) == Entering.CAPTURE:
			u.order = Order.new(Orders.ENTER, 0.0, 0.0, target.id)
			u.repath_timer = 0.0
		elif u.armed and Targeting.can_target(u.weapon, target):
			u.order = Order.new(Orders.ATTACK, 0.0, 0.0, target.id)
			u.target_id = target.id
			u.repath_timer = 0.0
		else:
			movers.append(u)
	if not movers.is_empty():
		_assign_group_destinations(movers, target.x, target.y, Orders.MOVE)
	return true


func _stop(player: int, cmd: Dictionary) -> bool:
	var units := own_units(player, cmd["ids"])
	for u in units:
		u.order = null
		u.target_id = 0
		Navigation.halt_nav(u)
		if u.next_tile >= 0:
			var c := world.map.tile_center(u.next_tile)
			u.guard_x = c.x
			u.guard_y = c.y
		else:
			u.guard_x = u.x
			u.guard_y = u.y
	return units.size() > 0


func _harvest(player: int, cmd: Dictionary) -> bool:
	var units := own_units(player, cmd["ids"])
	var others: Array[Unit] = []
	for u in units:
		if u.is_harvester:
			world.harvesting.assign_field(u, float(cmd["x"]), float(cmd["y"]))
		else:
			others.append(u)
	if not others.is_empty():
		_assign_group_destinations(others, float(cmd["x"]), float(cmd["y"]), Orders.MOVE)
	return units.size() > 0


func _enter(player: int, cmd: Dictionary) -> bool:
	var target := world.get_entity(int(cmd["targetId"]))
	var units := own_units(player, cmd["ids"])
	if target == null or not target.is_building or target.dead or units.is_empty():
		return false
	var tb := target as Building
	var movers: Array[Unit] = []
	for u in units:
		var action := Entering.enter_action(world, u, target)
		if action == Entering.DOCK:
			world.harvesting.assign_refinery(u, tb)
		elif action == Entering.REPAIR:
			u.order = Order.new(Orders.ENTER, 0.0, 0.0, target.id)
			u.repath_timer = 0.0
			u.nav = null
		elif action == Entering.CAPTURE:
			u.order = Order.new(Orders.ENTER, 0.0, 0.0, target.id)
			u.repath_timer = 0.0
		elif u.armed and world.are_enemies(player, target.owner) and Targeting.can_target(u.weapon, target):
			u.order = Order.new(Orders.ATTACK, 0.0, 0.0, target.id)
			u.repath_timer = 0.0
		else:
			movers.append(u)
	if not movers.is_empty():
		_assign_group_destinations(movers, target.x, target.y + float(tb.h) / 2.0 + 1.0, Orders.MOVE)
	return true


func _sell(player: int, id: int) -> bool:
	var e := world.get_entity(id)
	if e == null or not e.is_building or e.dead or e.owner != player:
		return false
	var b := e as Building
	var factor := 1.0 if b.complete() else b.build_progress
	var refund := Bits.js_round(float(b.def["cost"]) * Const.SELL_REFUND * (b.hp / b.max_hp) * factor)
	world.players[player].credits += refund
	world.emit(Protocol.Event.SOLD, { "owner": player, "entityType": b.type, "tx": b.tx, "ty": b.ty, "w": b.w, "h": b.h })
	world.despawn(b)
	return true


## Startet (`enabled`) oder stoppt die Reparatur einer Struktur. Idempotent.
func _set_repair(player: int, id: int, enabled: bool) -> bool:
	var e := world.get_entity(id)
	if e == null or not e.is_building or e.dead or e.owner != player:
		return false
	var b := e as Building
	if enabled and b.hp >= b.max_hp:
		return false
	b.repairing = enabled
	return true
