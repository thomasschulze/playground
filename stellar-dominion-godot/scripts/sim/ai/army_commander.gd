class_name ArmyCommander
extends RefCounted
## Führt eine KI-Armee: verteidigt die Basis gegen Eindringlinge und startet wachsende Angriffswellen
## gegen feindliche Spieler in den Abständen des KI-Profils.

const DEFENCE_RADIUS := 12.0

var world: SimWorld
var player: int
var profile: Dictionary
var next_wave: float
var wave_size: int
var waves := 0
## Ids der Einheiten in einer Angriffswelle (KI-Buchführung, kein Einheitenzustand)
var wave_ids: Dictionary = {}


func _init(w: SimWorld, p: int, prof: Dictionary) -> void:
	world = w
	player = p
	profile = prof
	next_wave = float(prof["firstWave"])
	wave_size = int(prof["waveSize"])


func update() -> void:
	var army: Array[Unit] = []
	var alive := {}
	for u in world.units:
		if not u.dead and u.owner == player and u.armed and not u.is_harvester:
			army.append(u)
			alive[u.id] = true
	for id in wave_ids.keys():
		if not alive.has(id):
			wave_ids.erase(id)
	_defend(army)
	_launch_wave(army)
	_push_waves(army)


## Nächste feindliche Einheit im Verteidigungsradius um eine eigene Struktur.
func _find_intruder() -> Unit:
	var own: Array[Building] = []
	for b in world.buildings:
		if not b.dead and b.owner == player and not b.def.get("wall", false):
			own.append(b)
	if own.is_empty():
		return null
	var best: Unit = null
	var best_d := DEFENCE_RADIUS
	for e in world.units:
		if not e.targetable() or e.owner == Const.NEUTRAL or not world.are_enemies(player, e.owner):
			continue
		for b in own:
			var d := Geometry.distance(e.x, e.y, b.x, b.y)
			if d < best_d:
				best_d = d
				best = e
	return best


func _defend(army: Array[Unit]) -> void:
	var intruder := _find_intruder()
	if intruder == null:
		return
	var base := world.base_center(player)
	var ids: Array = []
	for u in army:
		if wave_ids.has(u.id) and Geometry.distance(u.x, u.y, base.x, base.y) >= DEFENCE_RADIUS + 6.0:
			continue
		var free := u.order == null or u.order.type == Orders.MOVE or (u.order.type == Orders.ATTACK and world.get_entity(u.order.target_id) == null)
		if not free:
			continue
		if intruder.is_air and not u.weapon["air"]:
			continue
		ids.append(u.id)
	if not ids.is_empty():
		world.issue(player, { "type": Protocol.Command.ATTACK, "ids": ids, "targetId": intruder.id })


func _launch_wave(army: Array[Unit]) -> void:
	if world.time < next_wave:
		return
	var idle: Array[Unit] = []
	for u in army:
		if not wave_ids.has(u.id) and u.order == null:
			idle.append(u)
	if idle.size() < wave_size:
		if world.time > next_wave + float(profile["waveInterval"]):
			next_wave = world.time + 30.0  # weiter ansparen
		return
	var target := _choose_target(world.base_center(player))
	if target == null:
		return
	# Welle losschicken, den Rest als Besatzung zu Hause lassen (stabil nach max_hp absteigend)
	var decorated: Array = []
	for k in idle.size():
		decorated.append([idle[k].max_hp, k, idle[k]])
	decorated.sort_custom(func(a: Array, b: Array) -> bool: return a[0] > b[0] or (a[0] == b[0] and a[1] < b[1]))
	var ids: Array = []
	for k in mini(wave_size, decorated.size()):
		var u: Unit = decorated[k][2]
		wave_ids[u.id] = true
		ids.append(u.id)
	world.issue(player, { "type": Protocol.Command.ATTACK_MOVE, "ids": ids, "x": target.x, "y": target.y })
	waves += 1
	next_wave = world.time + float(profile["waveInterval"])
	wave_size = mini(int(profile["maxWave"]), wave_size + int(profile["waveGrowth"]))


## Wellen-Einheiten, die ihre Angriffsbewegung beendet haben, rücken zum nächsten Ziel vor.
func _push_waves(army: Array[Unit]) -> void:
	var stalled: Array[Unit] = []
	for u in army:
		if wave_ids.has(u.id) and u.order == null and world.get_entity(u.target_id) == null:
			stalled.append(u)
	if stalled.is_empty():
		return
	var target := _choose_target(Vector2(stalled[0].x, stalled[0].y), true)
	if target != null:
		var ids: Array = []
		for u in stalled:
			ids.append(u.id)
		world.issue(player, { "type": Protocol.Command.ATTACK_MOVE, "ids": ids, "x": target.x, "y": target.y })


## Manchmal Ernter, sonst die nächste feindliche Struktur.
func _choose_target(from: Vector2, nearest_only: bool = false) -> Entity:
	if not nearest_only and world.rng.chance(0.3):
		var harvesters: Array = []
		for u in world.units:
			if u.is_harvester and not u.dead and world.are_enemies(player, u.owner) and u.owner != Const.NEUTRAL:
				harvesters.append(u)
		var harv := _nearest(from, harvesters)
		if harv != null:
			return harv
	var structures: Array = []
	for b in world.buildings:
		if not b.dead and world.are_enemies(player, b.owner) and not b.def.get("wall", false):
			structures.append(b)
	var s := _nearest(from, structures)
	if s != null:
		return s
	var units: Array = []
	for u in world.units:
		if u.targetable() and u.owner != Const.NEUTRAL and world.are_enemies(player, u.owner):
			units.append(u)
	return _nearest(from, units)


func _nearest(from: Vector2, list: Array) -> Entity:
	var best: Entity = null
	var best_d := INF
	for e: Entity in list:
		var d := Geometry.distance(e.x, e.y, from.x, from.y)
		if d < best_d:
			best_d = d
			best = e
	return best
