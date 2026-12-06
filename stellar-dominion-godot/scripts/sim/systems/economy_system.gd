class_name EconomySystem
extends RefCounted
## Energie, Kreditlager, Radarverfügbarkeit, Gebäudereparatur, Reparaturplattformen und
## Kristallnachwuchs um Quellen.

const REPAIR_RATE := 0.04            # Anteil der max. HP pro Sekunde
const REPAIR_COST_FACTOR := 0.5      # volle Reparatur kostet die Hälfte der Baukosten
const PAD_HEAL_RATE := 30.0          # HP pro Sekunde
const PAD_COST_FACTOR := 0.4
const SPRING_INTERVAL := 4.0
const SPRING_GROWTH := 110
const SPRING_RADIUS := 3

var world: SimWorld
var spring_timer := SPRING_INTERVAL
## Spielerindex → hatte beim letzten Update genug Energie (Erkennung der Alarmflanke)
var power_ok: Dictionary = {}


func _init(w: SimWorld) -> void:
	world = w


func update(dt: float) -> void:
	update_power()
	_repair_structures(dt)
	_service_pads(dt)
	_grow_crystals(dt)


func update_power() -> void:
	var radar := {}
	for p in world.players:
		p.power_produced = 0.0
		p.power_used = 0.0
		p.storage = 0.0
	for b in world.buildings:
		if b.dead or not b.complete():
			continue
		if b.owner < 0 or b.owner >= world.players.size():
			continue
		var p := world.players[b.owner]
		var power := float(b.def.get("power", 0))
		if power > 0.0:
			p.power_produced += power * (0.5 + 0.5 * (b.hp / b.max_hp))
		else:
			p.power_used -= power
		p.storage += float(b.def.get("storage", 0))
		if b.def.get("special") == "radar":
			radar[p.index] = true
	for p in world.players:
		p.power_produced = Bits.js_round(p.power_produced)
		var ok := p.power_produced >= p.power_used
		if not ok and power_ok.get(p.index, null) != false and p.power_used > 0.0:
			world.emit(Protocol.Event.LOW_POWER, { "owner": p.index })
		power_ok[p.index] = ok
		p.has_radar = radar.has(p.index) and ok
	for b in world.buildings:
		if not b.dead:
			b.powered = power_ok.get(b.owner, null) != false


func _repair_structures(dt: float) -> void:
	for b in world.buildings:
		if b.dead or not b.repairing:
			continue
		if b.hp >= b.max_hp:
			b.repairing = false
			continue
		var p := world.players[b.owner]
		var heal := minf(b.max_hp - b.hp, maxf(8.0, b.max_hp * REPAIR_RATE) * dt)
		var cost := heal * ((float(b.def["cost"]) * REPAIR_COST_FACTOR) / b.max_hp)
		if p.credits < cost:
			b.repairing = false
			continue
		p.credits -= cost
		b.hp += heal


func _service_pads(dt: float) -> void:
	var map := world.map
	for b in world.buildings:
		if b.dead or b.def.get("special") != "repair" or not b.complete():
			continue
		b.producing = false
		if not b.powered:
			continue
		var p := world.players[b.owner]
		for i in b.tiles(map.w):
			var e := world.get_entity(map.unit_at[i])
			if e == null or e.is_building:
				continue
			var u := e as Unit
			if u.owner != b.owner or not u.is_vehicle or u.hp >= u.max_hp or u.moving:
				continue
			var heal := minf(u.max_hp - u.hp, PAD_HEAL_RATE * dt)
			var cost := heal * ((float(u.def["cost"]) * PAD_COST_FACTOR) / u.max_hp)
			if p.credits < cost:
				continue
			p.credits -= cost
			u.hp += heal
			b.producing = true


func _grow_crystals(dt: float) -> void:
	var map := world.map
	if map.springs.is_empty():
		return
	spring_timer -= dt
	if spring_timer > 0.0:
		return
	spring_timer = SPRING_INTERVAL
	var changed := false
	for s in map.springs:
		for tries in 3:
			var x := s.x + world.rng.int_range(-SPRING_RADIUS, SPRING_RADIUS)
			var y := s.y + world.rng.int_range(-SPRING_RADIUS, SPRING_RADIUS)
			if not map.in_bounds(x, y):
				continue
			var i := map.idx(x, y)
			if not map.can_hold_resource(i) or map.building_at[i] != 0:
				continue
			if map.resource[i] >= TerrainDefs.RESOURCE_MAX:
				continue
			map.resource[i] = mini(TerrainDefs.RESOURCE_MAX, map.resource[i] + SPRING_GROWTH)
			changed = true
			break
	if changed:
		map.touch_resources()
