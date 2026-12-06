class_name ProductionPlanner
extends RefCounted
## Hält die Ernterzahl einer KI oben und gibt überschüssige Credits für eine gewichtete Armeemischung aus.

var world: SimWorld
var player: int
var profile: Dictionary


func _init(w: SimWorld, p: int, prof: Dictionary) -> void:
	world = w
	player = p
	profile = prof


func update() -> void:
	var p := world.players[player]
	var prod := world.production
	var harvesters := 0
	var army := 0
	for u in world.units:
		if u.dead or u.owner != player:
			continue
		if u.is_harvester:
			harvesters += 1
		elif u.armed:
			army += 1
	var options: Dictionary = {}  # Item → BuildOption
	for o in world.build_options(player):
		options[o.item] = o
	var vq := prod.queue_of(player, Protocol.Category.VEHICLE)
	var vitems: Array = vq["items"]
	var refineries := world.count_buildings(player, "refinery", true)
	var wanted := mini(int(profile["maxHarvesters"]), Bits.js_round_i(float(refineries) * float(profile["harvestersPerRefinery"])))
	var queued_harvesters := 0
	for i in vitems:
		if i == "harvester":
			queued_harvesters += 1
	var har_opt: BuildOption = options.get("harvester")
	if harvesters + queued_harvesters < maxi(wanted, 1 if refineries > 0 else 0) and har_opt != null and har_opt.prerequisites_met:
		if harvesters == 0 and vitems.size() > 0 and vitems[0] != "harvester":
			# gar kein Einkommen: Ernter an die Spitze
			for item: String in vitems.duplicate():
				world.issue(player, { "type": Protocol.Command.CANCEL, "item": item })
		world.issue(player, { "type": Protocol.Command.BUILD, "item": "harvester" })
		return
	if harvesters == 0 and refineries > 0:
		return
	if p.credits < float(profile["reserve"]) or army >= int(profile["maxArmy"]):
		return
	for category: StringName in [Protocol.Category.INFANTRY, Protocol.Category.VEHICLE, Protocol.Category.AIR]:
		if (prod.queue_of(player, category)["items"] as Array).size() >= 2:
			continue
		var choices: Array = []
		for item: String in AiProfile.UNIT_WEIGHTS:
			var o: BuildOption = options.get(item)
			if o != null and o.category == category and o.can_queue:
				choices.append([item, AiProfile.UNIT_WEIGHTS[item]])
		var pick: Variant = world.rng.weighted(choices)
		if pick != null:
			world.issue(player, { "type": Protocol.Command.BUILD, "item": pick })
