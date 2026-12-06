class_name OrderSystem
extends RefCounted
## Verhalten je Einheit nach aktuellem Auftrag: idle/Wache (Auto-Zielerfassung), Bewegen, Angriff,
## Angriffsbewegung, Betreten (Erobern / Reparaturplattform). Ernter steuert das HarvestSystem,
## Bestien und Landungsschiffe ihre eigenen Systeme.

const GUARD_LEASH := 3.0
const SCAN_INTERVAL := 0.5
const CHASE_REPATH := 1.0

var world: SimWorld


func _init(w: SimWorld) -> void:
	world = w


func update(dt: float) -> void:
	for u in world.units:
		if u.dead or u.is_scripted:
			continue
		u.scan_timer -= dt
		u.repath_timer -= dt
		if u.order == null:
			_idle(u)
		else:
			match u.order.type:
				Orders.MOVE: _move(u)
				Orders.ATTACK: _attack(u)
				Orders.ATTACK_MOVE: _attack_move(u)
				Orders.ENTER: _enter(u)
				Orders.DEPLOY: _deploy(u, dt)
		_update_state(u)


func _update_state(u: Unit) -> void:
	if u.is_harvester:
		return
	if u.target_id != 0 and world.get_entity(u.target_id) != null:
		u.state = "attack"
	elif u.moving:
		u.state = "move"
	else:
		u.state = "idle"


func _idle(u: Unit) -> void:
	if not u.armed:
		return
	var t := world.get_entity(u.target_id)
	if t != null and Targeting.can_target(u.weapon, t):
		var leash := u.sight + GUARD_LEASH
		var dx := t.x - u.guard_x
		var dy := t.y - u.guard_y
		if sqrt(dx * dx + dy * dy) > leash:
			u.target_id = 0
			_return_to_guard(u)
			return
		_engage(u, t, true)
		return
	if u.target_id != 0:
		u.target_id = 0
		_return_to_guard(u)
	if u.scan_timer <= 0.0:
		u.scan_timer = SCAN_INTERVAL + world.rng.next() * 0.25
		var radius := maxf(u.sight, float(u.weapon["range"]))
		var found := Targeting.find_target(world, u, radius)
		if found != null:
			if Navigation.is_nav_idle(u):
				u.guard_x = u.x
				u.guard_y = u.y
			u.target_id = found.id


func _return_to_guard(u: Unit) -> void:
	var dx := u.x - u.guard_x
	var dy := u.y - u.guard_y
	if sqrt(dx * dx + dy * dy) > 1.2:
		Navigation.set_destination(world, u, world.map.tile_index_at(u.guard_x, u.guard_y))


func _move(u: Unit) -> void:
	# Einheiten mit Turm beschießen Gelegenheitsziele, ohne den Pfad zu verlassen
	if u.armed and u.has_turret and u.scan_timer <= 0.0:
		u.scan_timer = SCAN_INTERVAL
		var t := Targeting.find_target(world, u, float(u.weapon["range"]))
		u.target_id = t.id if t != null else 0
	if Navigation.is_nav_idle(u):
		Navigation.hold_position(u)


func _attack(u: Unit) -> void:
	var t := world.get_entity(u.order.target_id)
	if t == null or t.dead or not u.armed or not Targeting.can_target(u.weapon, t) or t.owner == u.owner:
		Navigation.halt_nav(u)
		Navigation.hold_position(u)
		return
	_engage(u, t, true)


func _attack_move(u: Unit) -> void:
	var order := u.order
	var t := world.get_entity(u.target_id)
	if t != null:
		var dx := t.x - u.x
		var dy := t.y - u.y
		if not u.armed or not Targeting.can_target(u.weapon, t) or sqrt(dx * dx + dy * dy) > u.sight + 3.0:
			t = null
			u.target_id = 0
			u.nav = null
	if t == null and u.armed and u.scan_timer <= 0.0:
		u.scan_timer = SCAN_INTERVAL + world.rng.next() * 0.2
		t = Targeting.find_target(world, u, maxf(u.sight, float(u.weapon["range"])))
		if t != null:
			u.target_id = t.id
			Navigation.halt_nav(u)
	if t != null:
		_engage(u, t, true)
		return
	if u.nav == null and u.next_tile < 0:
		var goal := world.map.tile_index_at(order.x, order.y)
		var ddx := order.x - u.x
		var ddy := order.y - u.y
		if sqrt(ddx * ddx + ddy * ddy) < 1.5 or order.arrived:
			Navigation.hold_position(u)
			return
		if u.is_air:
			Navigation.set_air_destination(u, order.x, order.y)
		else:
			Navigation.set_destination(world, u, goal)
			order.tries += 1
			if order.tries > 25:
				order.arrived = true


## Auf ein Ziel zulaufen, bis es in Reichweite ist, dann Position halten (das Kampfsystem schießt).
func _engage(u: Unit, t: Entity, chase: bool) -> void:
	var weapon := u.weapon
	u.target_id = t.id
	if Targeting.in_weapon_range(u, t, weapon):
		if u.is_air:
			u.nav = null
		else:
			Navigation.halt_nav(u)
		return
	if not chase:
		return
	var min_range := float(weapon["minRange"])
	if min_range > 0.0 and Targeting.centre_distance(u, t) < min_range:
		_back_off(u, t)
		return
	if u.is_air:
		if u.nav == null or u.repath_timer <= 0.0:
			u.repath_timer = 0.5
			var ang := atan2(u.y - t.y, u.x - t.x)
			var keep := float(weapon["range"]) * 0.75
			Navigation.set_air_destination(u, t.x + cos(ang) * keep, t.y + sin(ang) * keep)
		return
	if u.repath_timer <= 0.0 or u.nav == null:
		u.repath_timer = CHASE_REPATH
		var goal := Navigation.approach_tile(world, u, t)
		if u.nav == null or u.nav.goal != goal:
			Navigation.set_destination(world, u, goal)


func _back_off(u: Unit, t: Entity) -> void:
	if u.nav != null:
		return
	var ang := atan2(u.y - t.y, u.x - t.x)
	var tx := u.x + cos(ang) * 3.0
	var ty := u.y + sin(ang) * 3.0
	var tile := Navigation.nearest_free_tile(world, tx, ty, u.move_class, 3)
	if tile >= 0:
		Navigation.set_destination(world, u, tile)


func _deploy(u: Unit, dt: float) -> void:
	if not Navigation.is_nav_idle(u):
		return
	var order := u.order
	if order.wait > 0.0:
		order.wait -= dt
		return
	u.order = null
	world.deployment.deploy(u.owner, u.id, order.attempt)


## Betreten-Verhalten; jede Berechtigung kommt aus der gemeinsamen Regel in Entering (OO-021).
func _enter(u: Unit) -> void:
	var target := world.get_entity(u.order.target_id)
	match Entering.enter_action(world, u, target):
		Entering.CAPTURE: _approach_for_capture(u, target as Building)
		Entering.REPAIR: _drive_onto_pad(u, target as Building)
		_: u.order = null  # Ziel weg, Besitzer gewechselt oder nicht mehr betretbar


func _approach_for_capture(u: Unit, target: Building) -> void:
	if Navigation.distance_to(u, target) <= 1.15 and u.next_tile < 0:
		_capture(u, target)
		return
	if u.nav == null and u.repath_timer <= 0.0:
		u.repath_timer = CHASE_REPATH
		Navigation.set_destination(world, u, Navigation.approach_tile(world, u, target))


func _drive_onto_pad(u: Unit, pad: Building) -> void:
	var on_pad := u.tile >= 0 and world.map.building_at[u.tile] == pad.id
	if on_pad and u.next_tile < 0:
		Navigation.hold_position(u)
		return
	if u.nav != null or u.repath_timer > 0.0:
		return
	u.repath_timer = CHASE_REPATH
	var free := -1
	for i in pad.tiles(world.map.w):
		if world.map.unit_at[i] == 0:
			free = i
			break
	if free < 0:
		u.order = null
		return
	Navigation.set_destination(world, u, free)


## Techniker: beschädigtes Gebäude erobern oder gesundes sabotieren.
func _capture(u: Unit, b: Building) -> void:
	if b.hp < b.max_hp * 0.5:
		var old_owner := b.owner
		b.owner = u.owner
		b.target_id = 0
		b.repairing = false
		world.emit(Protocol.Event.CAPTURED, { "id": b.id, "entityType": b.type, "owner": u.owner, "previousOwner": old_owner })
		world.structures_changed()
	else:
		Damage.apply_damage(world, b, b.max_hp * 0.3, "he", u, u.owner)
	world.remove_entity(u)  # der Techniker wird verbraucht, nicht getötet
