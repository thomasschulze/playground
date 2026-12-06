class_name StatusEffects
extends RefCounted
## Statuseffekte: Tempo, Rüstung, Hinzufügen/Entfernen, Zugbeginn (src/game/status.js).

const StatusTable = preload("res://scripts/data/status.gd")


static func speed_of(a: Actor) -> float:
	var s := float(a.speed)
	if a.has_status("verlangsamt"):
		s *= 0.6
	if a.has_status("hast"):
		s *= 1.4
	return s


static func eff_armor(a: Actor) -> float:
	var v := float(a.armor)
	if a.has_status("virus"):
		v *= 0.7
	if a.has_status("panzer"):
		v *= 1.4
	return v


## Fügt einen Status hinzu (oder frischt ihn auf). Maschinen sind immun gegen Blutung/Gift.
static func add_status(game: Game, actor: Actor, id: String, turns: int, power: Variant = 1) -> bool:
	if actor.robot and (id == "blutung" or id == "gift"):
		return false
	if id == "betaeubt":
		if actor.stun_immune > 0:
			return false
		if actor.boss:
			turns = 1
	var ex: Variant = actor.get_status(id)
	if ex != null:
		ex["turns"] = maxi(int(ex["turns"]), turns)
		ex["power"] = max(ex["power"], power)
	else:
		actor.statuses.append({"id": id, "turns": turns, "power": power})
	game.events.status.emit({"actor": actor, "id": id})
	return true


static func remove_status(actor: Actor, id: String) -> void:
	actor.statuses = actor.statuses.filter(func(s: Dictionary) -> bool: return s["id"] != id)


## Beginn des Zuges eines Akteurs: Schaden über Zeit, Dauer herunterzählen. Liefert true, wenn der Zug ausfällt.
static func start_turn(game: Game, actor: Actor) -> bool:
	var skip := false
	if actor.stun_immune > 0:
		actor.stun_immune -= 1
	for s: Dictionary in actor.statuses.duplicate():
		var lvl := float(actor.level if actor.level != 0 else 1)
		var sid: String = s["id"]
		var power := float(s["power"])
		if sid == "blutung":
			game.damage(null, actor, JsMath.round((1.5 + lvl * 0.3) * power), "blutung", {"dot": true})
		elif sid == "gift" or sid == "virus":
			game.damage(null, actor, JsMath.round((2.0 + lvl * 0.4) * power), "gift", {"dot": true})
		elif sid == "brennen":
			game.damage(null, actor, JsMath.round((2.5 + lvl * 0.5) * power), "feuer", {"dot": true})
		if not actor.alive:
			return true
		if sid == "betaeubt":
			skip = true
			if actor.boss:
				actor.stun_immune = 4
		s["turns"] = int(s["turns"]) - 1
		if s["turns"] <= 0:
			remove_status(actor, sid)
			if sid == "schild":
				actor.shield = 0.0
			if sid == "betaeubt":
				actor.stun_immune = maxi(actor.stun_immune, 4 if actor.boss else 1)
	for k in actor.cooldowns.keys():
		if actor.cooldowns[k] > 0:
			actor.cooldowns[k] -= 1
	return skip


static func status_name(id: String) -> String:
	return StatusTable.STATUS[id]["name"] if StatusTable.STATUS.has(id) else id
