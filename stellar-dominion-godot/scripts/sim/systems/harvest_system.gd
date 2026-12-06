class_name HarvestSystem
extends RefCounted
## Zustandsautomat der Erntefahrzeuge: seek → toField → mine → toRefinery → unload → seek …
## Aktiv, solange der Auftrag `harvest` ist. Besitzt den Erntezustand aller Ernter und die Tabelle der
## beanspruchten Kristallfelder; anderer Code nutzt nur die Methoden (activate, assign_field, …).

const MINE_CHUNK_INTERVAL := 0.5
const SILO_WARNING_THROTTLE := 20.0

var world: SimWorld
## Feldindex → Ernter-Id
var claims: Dictionary = {}


func _init(w: SimWorld) -> void:
	world = w


# ---------------------------------------------------------------- Befehle

## Ernter zum Abbau in der Nähe von (x, y) schicken.
func assign_field(u: Unit, x: float, y: float) -> void:
	_release_claim(u)
	_leave_dock(u)
	u.order = Order.new(Orders.HARVEST)
	if u.harvest == null:
		u.harvest = HarvestState.new(x, y)
	u.harvest.state = &"seek"
	u.harvest.timer = 0.0
	u.harvest.field_x = x
	u.harvest.field_y = y
	u.nav = null


## Ein frisch erzeugter Ernter beginnt zu arbeiten: das nächstgelegene Feld abbauen.
func activate(u: Unit) -> void:
	assign_field(u, u.x, u.y)


## Ernter an einer bestimmten Raffinerie entladen lassen.
func assign_refinery(u: Unit, refinery: Building) -> void:
	_release_claim(u)
	u.order = Order.new(Orders.HARVEST)
	if u.harvest == null:
		u.harvest = HarvestState.new(u.x, u.y)
	u.harvest.state = &"toRefinery"
	u.harvest.refinery_id = refinery.id
	u.harvest.timer = 0.0
	u.nav = null


## Eine Einheit verlässt das Spiel: Anspruch und Dock freigeben.
func detach(u: Unit) -> void:
	if u.harvest == null:
		return
	_release_claim(u)
	_leave_dock(u)


## Eine Raffinerie wurde entfernt: Ernter auf dem Weg dorthin suchen eine andere.
func on_refinery_removed(refinery_id: int) -> void:
	for u in world.units:
		if u.harvest != null and u.harvest.refinery_id == refinery_id:
			u.harvest.refinery_id = 0


# ---------------------------------------------------------------- Ansprüche

func _claim(u: Unit, tile: int) -> void:
	_release_claim(u)
	claims[tile] = u.id
	u.harvest.claim = tile


func _release_claim(u: Unit) -> void:
	if u.harvest == null or u.harvest.claim < 0:
		return
	if claims.get(u.harvest.claim, -1) == u.id:
		claims.erase(u.harvest.claim)
	u.harvest.claim = -1


## Hält ein anderer Ernter (nicht `by_other_than`) einen lebenden Anspruch auf das Feld?
func is_claimed(tile: int, by_other_than: int) -> bool:
	if not claims.has(tile):
		return false
	var id: int = claims[tile]
	if id == by_other_than:
		return false
	var holder := world.entities.get(id) as Entity
	if holder == null or holder.dead or holder.is_building or (holder as Unit).harvest == null or (holder as Unit).harvest.claim != tile:
		claims.erase(tile)
		return false
	return true


# ---------------------------------------------------------------- Update

func update(dt: float) -> void:
	for u in world.units:
		if u.dead or not u.is_harvester:
			continue
		if u.harvest == null:
			u.harvest = HarvestState.new(u.x, u.y)
		var h := u.harvest
		u.cargo_fill = u.cargo_amount / float(u.def["capacity"])
		if u.order == null or u.order.type != Orders.HARVEST:
			u.harvesting = false
			if h.state != &"seek":
				_release_claim(u)
				_leave_dock(u)
				h.state = &"seek"
			u.state = "move" if u.moving else "idle"
			continue
		h.timer -= dt
		match h.state:
			&"seek": _seek(u, h)
			&"toField": _to_field(u, h)
			&"mine": _mine(u, h)
			&"toRefinery": _to_refinery(u, h)
			&"unload": _unload(u, h, dt)
			_: h.state = &"seek"
		if h.state == &"mine":
			u.state = "harvest"
		elif h.state == &"unload":
			u.state = "unload"
		else:
			u.state = "move" if u.moving else "idle"


func _seek(u: Unit, h: HarvestState) -> void:
	u.harvesting = false
	if u.cargo_amount >= float(u.def["capacity"]):
		h.state = &"toRefinery"
		return
	if h.timer > 0.0:
		return
	var tile := _find_resource_tile(u, h.field_x, h.field_y)
	if tile < 0:
		h.timer = 3.0
		if u.cargo_amount > 0.0:
			h.state = &"toRefinery"
		return
	_claim(u, tile)
	Navigation.set_destination(world, u, tile)
	h.state = &"toField"


func _to_field(u: Unit, h: HarvestState) -> void:
	var map := world.map
	if u.nav != null or u.next_tile >= 0:
		return
	if u.tile == h.claim and map.resource[u.tile] > 0:
		h.state = &"mine"
		h.timer = MINE_CHUNK_INTERVAL
		return
	# Feld nicht erreicht: hier abbauen, falls möglich, sonst neu suchen
	_release_claim(u)
	if map.resource[u.tile] > 0 and not is_claimed(u.tile, u.id):
		_claim(u, u.tile)
		h.state = &"mine"
		h.timer = MINE_CHUNK_INTERVAL
		return
	h.state = &"seek"
	h.timer = 0.5


func _mine(u: Unit, h: HarvestState) -> void:
	var map := world.map
	u.harvesting = true
	var tile := u.tile
	if h.timer > 0.0:
		return
	h.timer = MINE_CHUNK_INTERVAL
	var capacity := float(u.def["capacity"])
	var room := capacity - u.cargo_amount
	var take := minf(minf(float(map.resource[tile]), room), Bits.js_round(float(u.def["harvestRate"]) * MINE_CHUNK_INTERVAL))
	if take > 0.0:
		# Uint16Array-Zuweisung im Original schneidet ab
		map.resource[tile] = int(float(map.resource[tile]) - take)
		u.cargo_amount += take
		map.touch_resources()
	h.field_x = u.x
	h.field_y = u.y
	if u.cargo_amount >= capacity:
		_release_claim(u)
		u.harvesting = false
		h.state = &"toRefinery"
		return
	if map.resource[tile] <= 0:
		_release_claim(u)
		u.harvesting = false
		h.state = &"seek"
		h.timer = 0.0


func _to_refinery(u: Unit, h: HarvestState) -> void:
	u.harvesting = false
	var ref := world.get_entity(h.refinery_id) as Building
	if ref == null or ref.dead or ref.owner != u.owner or not ref.complete():
		ref = _nearest_refinery(u)
		h.refinery_id = ref.id if ref != null else 0
	if ref == null:
		if h.timer <= 0.0:
			h.timer = 3.0
		return
	var dock := _dock_tile(ref)
	if u.tile == dock and u.next_tile < 0:
		h.state = &"unload"
		h.unloaded = 0.0
		ref.docked = u.id
		u.facing = -PI / 2.0
		return
	if u.nav != null or u.next_tile >= 0:
		return
	if h.timer > 0.0:
		return
	var map := world.map
	var occ := map.unit_at[dock]
	if occ != 0 and occ != u.id:
		# Dock besetzt: in der Nähe warten
		h.timer = 1.0
		var d := map.tile_center(dock)
		var ddx := d.x - u.x
		var ddy := d.y - u.y
		if sqrt(ddx * ddx + ddy * ddy) > 3.0:
			var wait := Navigation.nearest_free_tile(world, d.x, d.y + 2.0, u.move_class, 4)
			if wait >= 0:
				Navigation.set_destination(world, u, wait)
		return
	if not map.is_passable(dock, u.move_class):
		h.timer = 2.0
		return
	Navigation.set_destination(world, u, dock)
	h.timer = 0.5


func _unload(u: Unit, h: HarvestState, dt: float) -> void:
	var player := world.players[u.owner]
	var ref := world.get_entity(h.refinery_id) as Building
	if ref == null or ref.dead or u.tile != _dock_tile(ref):
		h.state = &"toRefinery"
		return
	ref.docked = u.id
	var room := player.storage - player.credits
	if room <= 0.0:
		if world.throttle("silos:%d" % u.owner, SILO_WARNING_THROTTLE):
			world.emit(Protocol.Event.SILOS_NEEDED, { "owner": u.owner })
		return
	var amount := minf(float(u.def["unloadRate"]) * dt, u.cargo_amount)
	var credit := minf(room, amount * world.income_multiplier(u.owner))
	u.cargo_amount -= amount
	player.credits += credit
	world.stats[u.owner]["harvested"] += credit
	h.unloaded += credit
	if u.cargo_amount <= 0.001:
		u.cargo_amount = 0.0
		world.emit(Protocol.Event.HARVEST_UNLOADED, { "owner": u.owner, "amount": Bits.js_round_i(h.unloaded), "x": u.x, "y": u.y })
		_leave_dock(u)
		h.state = &"seek"
		h.timer = 0.0


func _leave_dock(u: Unit) -> void:
	if u.harvest == null:
		return
	var ref := world.get_entity(u.harvest.refinery_id) as Building
	if ref != null and ref.docked == u.id:
		ref.docked = 0


func _dock_tile(ref: Building) -> int:
	var map := world.map
	var dock: Array = ref.def["dock"]
	var x := mini(map.w - 1, ref.tx + int(dock[0]))
	var y := mini(map.h - 1, ref.ty + int(dock[1]))
	return map.idx(x, y)


func _nearest_refinery(u: Unit) -> Building:
	var best: Building = null
	var best_d := INF
	for b in world.buildings:
		if b.dead or b.owner != u.owner or not b.def.has("dock") or not b.complete():
			continue
		var d := Geometry.distance(b.x, b.y, u.x, u.y)
		if d < best_d:
			best_d = d
			best = b
	return best


## Nächstes unbeanspruchtes, erreichbares Kristallfeld, bevorzugt in Richtung des gewählten Feldes.
func _find_resource_tile(u: Unit, px: float, py: float) -> int:
	var map := world.map
	var pf := world.pathfinder
	var comp := pf.component_of(u.move_class, u.tile if u.tile >= 0 else map.tile_index_at(u.x, u.y))
	var best := -1
	var best_score := INF
	var w := map.w
	var res := map.resource
	for i in res.size():
		if res[i] == 0:
			continue
		if pf.component_of(u.move_class, i) != comp:
			continue
		if is_claimed(i, u.id):
			continue
		var occ := map.unit_at[i]
		if occ != 0 and occ != u.id:
			continue
		if map.building_at[i] != 0:
			continue
		var cx := float(i % w) + 0.5
		var cy := float(i / w) + 0.5
		var score := Geometry.distance(cx, cy, px, py) * 1.5 + Geometry.distance(cx, cy, u.x, u.y) - float(res[i]) / 1000.0
		if score < best_score:
			best_score = score
			best = i
	return best
