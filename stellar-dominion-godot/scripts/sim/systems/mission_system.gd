class_name MissionSystem
extends RefCounted
## Missionsregeln: Ziele, Sieg/Niederlage, geskriptete Hinweise, Verstärkung und feindliche Wellen.
## Schreibt das Read-Model `world.mission`.

const CHECK_INTERVAL := 0.5

var world: SimWorld
var def: Dictionary
var check_timer := 0.0
var fired_hints: Dictionary = {}
var seen_events: Dictionary = {}
var reinforcement_index := 0
var wave_index := 0
var objective_defs: Array = []
var reinforcements: Array = []
var waves: Array = []


func _init(w: SimWorld, mission_def: Dictionary) -> void:
	world = w
	def = mission_def
	if mission_def.has("objectives"):
		objective_defs = mission_def["objectives"]
	else:
		objective_defs = [{ "type": "eliminate", "text": "Vernichten Sie alle feindlichen Kräfte." }]
	var survive := _find_objective("survive")
	var harvest := _find_objective("harvest")
	var m := MissionState.new()
	m.id = int(def["id"])
	m.title = def["title"]
	for o: Dictionary in objective_defs:
		m.objectives.append({ "text": o["text"], "done": false })
	m.timer = float(survive["seconds"]) if not survive.is_empty() else -1.0
	if not harvest.is_empty():
		m.progress = { "harvested": 0, "goal": harvest["goal"] }
	world.mission = m
	for o: Dictionary in objective_defs:
		if o["type"] == "destroy":
			world.protected_structures[o["building"]] = true
	reinforcements = _sorted_by_at(def.get("reinforcements", []))
	waves = _sorted_by_at(def.get("enemyWaves", []))


func _find_objective(type: String) -> Dictionary:
	for o: Dictionary in objective_defs:
		if o["type"] == type:
			return o
	return {}


## Stabil nach `at` aufsteigend sortierte Kopie.
static func _sorted_by_at(list: Array) -> Array:
	var decorated: Array = []
	for i in list.size():
		decorated.append([float(list[i]["at"]), i, list[i]])
	decorated.sort_custom(func(a: Array, b: Array) -> bool: return a[0] < b[0] or (a[0] == b[0] and a[1] < b[1]))
	var out: Array = []
	for d: Array in decorated:
		out.append(d[2])
	return out


## Merkt Ereignistypen für Hinweis-Auslöser (nur Ereignisse des menschlichen Spielers zählen).
func note_event(event: Dictionary) -> void:
	if event.has("owner") and event["owner"] != 0:
		return
	seen_events[String(event["type"])] = true


func update(dt: float) -> void:
	var m := world.mission
	var survive := _find_objective("survive")
	if not survive.is_empty():
		m.timer = maxf(0.0, float(survive["seconds"]) - world.time)
	if not m.progress.is_empty():
		m.progress["harvested"] = floori(world.stats[0]["harvested"])
	_schedule_arrivals()
	check_timer -= dt
	if check_timer > 0.0:
		return
	check_timer = CHECK_INTERVAL
	_update_hints()
	_check_defeats()
	if m.status == Protocol.MissionStatus.RUNNING:
		_evaluate()


func _schedule_arrivals() -> void:
	while reinforcement_index < reinforcements.size() and float(reinforcements[reinforcement_index]["at"]) <= world.time:
		var r: Dictionary = reinforcements[reinforcement_index]
		reinforcement_index += 1
		var base := world.base_center(0)
		world.dropships.launch(0, base.x + 2.0, base.y + 3.0, r["units"], true)
		if r.get("text"):
			world.emit(Protocol.Event.MESSAGE_POSTED, { "text": r["text"], "kind": Protocol.MessageKind.HINT })
	while wave_index < waves.size() and float(waves[wave_index]["at"]) <= world.time:
		var wave: Dictionary = waves[wave_index]
		wave_index += 1
		var owner := int(wave.get("enemy", 0)) + 1
		if owner >= world.players.size() or world.players[owner].defeated:
			continue
		var map := world.map
		var from := Zones.zone_center(wave.get("from", "n"), map.w, map.h, 4)
		var target := world.base_center(0)
		world.dropships.launch(owner, from.x, from.y, wave["units"], false, Order.new(Orders.ATTACK_MOVE, target.x, target.y))
		if wave.get("text"):
			world.emit(Protocol.Event.MESSAGE_POSTED, { "text": wave["text"], "kind": Protocol.MessageKind.WARNING })


func _message_kind(kind: Variant) -> StringName:
	if kind == "hint" or kind == "objective" or kind == "warning":
		return StringName(kind)
	return Protocol.MessageKind.HINT


func _update_hints() -> void:
	for hint: Dictionary in def.get("hints", []):
		var key: String = hint.get("id", hint["text"])
		if fired_hints.has(key):
			continue
		if hint.has("after") and not fired_hints.has(hint["after"]):
			continue
		var t: Dictionary = hint.get("trigger", {})
		var ok := true
		if t.has("time") and world.time < float(t["time"]):
			ok = false
		if ok and t.has("has") and world.count_buildings(0, t["has"], true) == 0:
			ok = false
		if ok and t.has("unit"):
			var found := false
			for u in world.units:
				if not u.dead and u.owner == 0 and u.type == t["unit"]:
					found = true
					break
			if not found:
				ok = false
		if ok and t.has("event") and not seen_events.has(t["event"]):
			ok = false
		if not ok:
			continue
		fired_hints[key] = true
		world.emit(Protocol.Event.MESSAGE_POSTED, { "text": hint["text"], "kind": _message_kind(hint.get("kind")) })


func _check_defeats() -> void:
	if world.time < 3.0:
		return
	for p in world.players:
		if p.defeated:
			continue
		var structures := 0
		for b in world.buildings:
			if not b.dead and b.owner == p.index and not b.def.get("wall", false):
				structures += 1
		if structures > 0:
			continue
		var units := 0
		for u in world.units:
			if u.dead or u.owner != p.index or u.is_scripted:
				continue
			if p.is_human or u.armed or u.def.get("special") == "deploy":
				units += 1
		if units > 0 or world.dropships.pending_cargo(p.index) > 0:
			continue
		_defeat(p)


func _defeat(p: PlayerState) -> void:
	p.defeated = true
	for c in p.queues:
		(p.queues[c] as ProductionQueue).items.clear()
	for u in world.units:
		if not u.dead and u.owner == p.index and not u.is_scripted:
			world.destroy(u)
	for b in world.buildings:
		if not b.dead and b.owner == p.index:
			world.destroy(b)
	world.emit(Protocol.Event.PLAYER_DEFEATED, { "owner": p.index })


func _evaluate() -> void:
	var m := world.mission
	var human := world.players[0]
	if human.defeated:
		m.status = Protocol.MissionStatus.LOST
		world.emit(Protocol.Event.MISSION_LOST, { "reason": Protocol.LossReason.DEFEAT })
		return
	for i in objective_defs.size():
		var state: Dictionary = m.objectives[i]
		if state["done"]:
			continue
		if _is_objective_met(objective_defs[i]):
			state["done"] = true
			world.emit(Protocol.Event.OBJECTIVE_COMPLETED, { "index": i })
	var all_done := true
	for o: Dictionary in m.objectives:
		if not o["done"]:
			all_done = false
			break
	if all_done:
		m.status = Protocol.MissionStatus.WON
		world.emit(Protocol.Event.MISSION_WON, {})


func _is_objective_met(o: Dictionary) -> bool:
	var human_team := world.players[0].team
	match String(o["type"]):
		"eliminate":
			if o.has("enemy"):
				var idx := int(o["enemy"]) + 1
				return world.players[idx].defeated if idx < world.players.size() else true
			for p in world.players:
				if p.team != human_team and not p.defeated:
					return false
			return true
		"destroy":
			for b in world.buildings:
				if not b.dead and b.type == o["building"] and world.players[b.owner].team != human_team:
					return false
			return true
		"harvest":
			return float(world.stats[0]["harvested"]) >= float(o["goal"])
		"survive":
			return world.time >= float(o["seconds"])
		_:
			return false
