class_name BasePlanner
extends RefCounted
## Entscheidet, welche Struktur eine KI als Nächstes baut, platziert sie und hält die Basis instand.

var world: SimWorld
var player: int
var profile: Dictionary
var placement: PlacementFinder
var blocked_until: Dictionary = {}
## Seitenleistenmodell des Spielers: Item → BuildOption
var options: Dictionary = {}


func _init(w: SimWorld, p: int, prof: Dictionary) -> void:
	world = w
	player = p
	profile = prof
	placement = PlacementFinder.new(w, p)


func update() -> void:
	var p := world.players[player]
	if world.count_buildings(player, "cyard", true) == 0:
		return
	# dasselbe Seitenleistenmodell wie beim Menschen (Reihenfolge/Fortschritt der Warteschlange aus queue_of)
	options = {}
	for o in world.build_options(player):
		options[o.item] = o
	var q := world.production.queue_of(player, Protocol.Category.STRUCTURE)
	if q["ready"]:
		_place_ready((q["items"] as Array)[0])
		return
	if (q["items"] as Array).is_empty() and not _saving_for_harvester():
		var next := _choose_next()
		if next != "" and p.credits >= minf(float(BuildingDefs.BUILDINGS[next]["cost"]) * 0.4, 600.0):
			world.issue(player, { "type": Protocol.Command.BUILD, "item": next })
	_repair_damaged()
	_raise_funds()


func _place_ready(item: String) -> void:
	var spot := placement.find(item)
	if not spot.is_empty():
		world.issue(player, { "type": Protocol.Command.PLACE, "item": item, "tx": spot["tx"], "ty": spot["ty"] })
		return
	world.issue(player, { "type": Protocol.Command.CANCEL, "item": item })
	blocked_until[item] = world.time + 45.0


func _can_build(item: String) -> bool:
	if float(blocked_until.get(item, 0.0)) > world.time:
		return false
	return _is_available(item)


## Erlaubt durch die Mission-Techliste und alle Strukturvoraussetzungen stehen.
func _is_available(item: String) -> bool:
	return options.has(item) and (options[item] as BuildOption).prerequisites_met


func _choose_next() -> String:
	var p := world.players[player]
	var surplus := p.power_produced - p.power_used
	if _can_build("power") and surplus < 25.0 and world.count_buildings(player, "power") < 10:
		return "power"
	var near_cap := p.storage > 0.0 and p.credits > p.storage - 250.0 and p.credits < p.storage + 300.0
	if _can_build("silo") and near_cap and world.count_buildings(player, "silo") < 4:
		return "silo"
	for entry: Array in AiProfile.STRUCTURE_ORDER:
		var type: String = entry[0]
		var n: int = entry[1]
		var def: Dictionary = BuildingDefs.BUILDINGS[type]
		if def.get("weapon") != null and n > int(profile["turrets"]):
			continue
		if world.count_buildings(player, type) >= n or not _can_build(type):
			continue
		var need := -float(def.get("power", 0))
		if need > 0.0 and surplus - need < 0.0 and _can_build("power"):
			return "power"
		return type
	return ""


## Wahr, solange die KI eine Raffinerie, aber keinen Ernter hat und einen bauen könnte: Geld zurücklegen.
func _saving_for_harvester() -> bool:
	if world.count_buildings(player, "refinery", true) == 0:
		return false
	for u in world.units:
		if not u.dead and u.owner == player and u.is_harvester:
			return false
	return _is_available("harvester")


## Notfall: kein Einkommen und zu wenig Geld – anderes Spielen abbrechen und Entbehrliches verkaufen.
func _raise_funds() -> void:
	var p := world.players[player]
	if not _saving_for_harvester():
		return
	var prod := world.production
	var vq := prod.queue_of(player, Protocol.Category.VEHICLE)
	var vitems: Array = vq["items"]
	var remaining := float(UnitDefs.UNITS["harvester"]["cost"]) - (float(vq["spent"]) if (vitems.size() > 0 and vitems[0] == "harvester") else 0.0)
	if p.credits >= remaining:
		return
	for category: StringName in [Protocol.Category.STRUCTURE, Protocol.Category.INFANTRY, Protocol.Category.AIR]:
		for item: String in prod.queue_of(player, category)["items"]:
			world.issue(player, { "type": Protocol.Command.CANCEL, "item": item })
	if p.credits >= remaining:
		return
	for type: String in ["silo", "wall", "repairpad", "hangar", "techcenter", "rturret", "turret", "radar", "barracks"]:
		if world.protected_structures.has(type):
			continue
		for b in world.buildings:
			if not b.dead and b.owner == player and b.type == type:
				world.issue(player, { "type": Protocol.Command.SELL, "id": b.id })
				return


func _repair_damaged() -> void:
	var p := world.players[player]
	if p.credits < 500.0:
		return
	for b in world.buildings:
		if b.dead or b.owner != player or b.repairing or not b.complete():
			continue
		if b.hp < b.max_hp * 0.6:
			world.issue(player, { "type": Protocol.Command.SET_REPAIR, "id": b.id, "enabled": true })
