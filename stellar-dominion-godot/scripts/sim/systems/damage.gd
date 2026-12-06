class_name Damage
extends RefCounted
## Schaden, Vergeltung, Zerstörung und Statistik.

const UNDER_ATTACK_THROTTLE := 8.0
const EXPLOSION_SIZE := { "inf": 1, "light": 2, "heavy": 3, "air": 2 }


## Wendet Waffenschaden auf eine Entity an (Panzerung, Vergeltung, Alarm, Zerstörung).
## `attacker` darf null/tot sein.
static func apply_damage(world: SimWorld, target: Entity, raw_damage: float, warhead: String, attacker: Entity, attacker_owner: int) -> void:
	if target.dead:
		return
	var mul := float((WeaponDefs.WARHEAD_VS_ARMOR[warhead] as Dictionary).get(target.armor, 1.0)) if WeaponDefs.WARHEAD_VS_ARMOR.has(warhead) else 1.0
	if mul <= 0.0:
		return
	target.hp -= raw_damage * mul
	_notify_attacked(world, target, attacker, attacker_owner)
	if not target.is_building and int(target.def["squad"]) > 1:
		var squad_max := int(target.def["squad"])
		(target as Unit).squad = maxi(1, ceili((maxf(0.0, target.hp) / target.max_hp) * float(squad_max)))
	if target.hp <= 0.0:
		kill_entity(world, target, attacker_owner, attacker)


static func _notify_attacked(world: SimWorld, target: Entity, attacker: Entity, attacker_owner: int) -> void:
	var owner := target.owner
	if owner == Const.NEUTRAL:
		if not target.is_building and (target as Unit).is_beast and (target as Unit).beast != null:
			(target as Unit).beast.hurt = true
		return
	if attacker_owner == owner:
		return
	world.attack_log[owner] = {
		"time": world.time, "x": target.x, "y": target.y,
		"attackerId": attacker.id if attacker != null else 0, "targetId": target.id,
	}
	var is_harvester := not target.is_building and (target as Unit).is_harvester
	var key := "underAttack:%d:%s" % [owner, "h" if is_harvester else String(target.kind)]
	if world.throttle(key, UNDER_ATTACK_THROTTLE):
		world.emit(Protocol.Event.UNDER_ATTACK, {
			"owner": owner, "targetId": target.id, "x": target.x, "y": target.y,
			"targetKind": String(target.kind), "isHarvester": is_harvester,
		})
	# Vergeltung für untätige bewaffnete Einheiten
	if not target.is_building and target.armed and attacker != null and not attacker.dead:
		var tu := target as Unit
		if tu.order == null and world.get_entity(tu.target_id) == null:
			if Targeting.can_target(tu.weapon, attacker):
				tu.target_id = attacker.id


## Verlust einer Entity: Tod-/Zerstörungsereignis plus Verlust- und Abschuss-Statistik.
static func record_loss(world: SimWorld, e: Entity, killer_owner: int) -> void:
	var unit := not e.is_building
	if unit:
		world.emit(Protocol.Event.UNIT_DIED, { "id": e.id, "entityType": e.type, "owner": e.owner, "x": e.x, "y": e.y, "killerOwner": killer_owner })
	else:
		var b := e as Building
		world.emit(Protocol.Event.BUILDING_DESTROYED, { "id": e.id, "entityType": e.type, "owner": e.owner, "tx": b.tx, "ty": b.ty, "w": b.w, "h": b.h, "killerOwner": killer_owner })
	var lost := "unitsLost" if unit else "buildingsLost"
	var killed := "unitsKilled" if unit else "buildingsKilled"
	if e.owner != Const.NEUTRAL:
		world.stats[e.owner][lost] += 1
	if killer_owner != Const.NEUTRAL and killer_owner != e.owner and killer_owner >= 0 and killer_owner < world.stats.size():
		world.stats[killer_owner][killed] += 1


## Explosionsgröße einer zerstörten Entity (1..4).
static func _explosion_size(e: Entity) -> int:
	if e.is_building:
		var b := e as Building
		return mini(4, maxi(2, ceili(float(b.w * b.h) / 2.0)))
	if (e as Unit).is_beast:
		return 4
	return int(EXPLOSION_SIZE.get(e.armor, 2))


## Zerstört eine Entity: entfernt sie aus dem Spiel, Ereignisse, Statistik, Veteranenrang des Killers.
static func kill_entity(world: SimWorld, e: Entity, killer_owner: int = Const.NEUTRAL, killer: Entity = null) -> void:
	if e.dead:
		return
	e.hp = 0.0
	world.remove_entity(e)
	record_loss(world, e, killer_owner)
	if e.is_building or e.armor != "inf":
		world.emit(Protocol.Event.EXPLODED, { "x": e.x, "y": e.y, "size": _explosion_size(e), "owner": e.owner })
	if killer != null and not killer.dead and killer_owner != e.owner:
		killer.kills += 1
		killer.rank = 2 if killer.kills >= 8 else (1 if killer.kills >= 3 else 0)
