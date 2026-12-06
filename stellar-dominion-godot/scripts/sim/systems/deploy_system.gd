class_name DeploySystem
extends RefCounted
## Entfaltungsregeln der MBF: Fußabdruck, Blockierer, eigene Einheiten zur Seite schicken und
## Entfalten in das Gebäude aus `deploysTo`. Genutzt von Befehlen, OrderSystem (Wiederholungen), KI und canDeploy.

## Wie oft eine MBF wartet, bis eigene Einheiten den Fußabdruck räumen, bevor sie aufgibt.
const DEPLOY_CLEAR_ATTEMPTS := 24
const DEPLOY_CLEAR_WAIT := 0.25

var world: SimWorld


func _init(w: SimWorld) -> void:
	world = w


## Größe `[w, h]` des Gebäudes, in das sich die Einheit entfaltet.
func footprint_size(u: Unit) -> Vector2i:
	var size: Array = BuildingDefs.BUILDINGS[u.def["deploysTo"]]["size"]
	return Vector2i(int(size[0]), int(size[1]))


## Ecke oben links des Gebäudes, wenn die Einheit auf `tile` entfaltet würde.
func footprint_at(u: Unit, tile: int) -> Vector2i:
	var w := world.map.w
	var s := footprint_size(u)
	return Vector2i((tile % w) - ((s.x - 1) >> 1), (tile / w) - ((s.y - 1) >> 1))


func footprint(u: Unit) -> Vector2i:
	return footprint_at(u, world.map.tile_index_at(u.x, u.y))


## Könnte `u` auf `tile` entfalten (eigene Einheiten dort würden ausweichen)?
func can_deploy_at(u: Unit, tile: int) -> bool:
	var f := footprint_at(u, tile)
	var s := footprint_size(u)
	var allow := func(id: int) -> bool:
		if id == u.id:
			return true
		var e := world.get_entity(id)
		return e == null or e.owner == u.owner
	return world.map.footprint_free(f.x, f.y, s.x, s.y, allow)


## Könnte sich eine entfaltbare Einheit an ihrer Position entfalten?
func can_deploy(u: Unit) -> bool:
	return u != null and u.def.get("special") == "deploy" and can_deploy_at(u, world.map.tile_index_at(u.x, u.y))


## Eigene Bodeneinheiten auf (oder auf dem Weg in) den künftigen Fußabdruck.
func blockers(u: Unit) -> Array[Unit]:
	var map := world.map
	var f := footprint(u)
	var s := footprint_size(u)
	var out: Array[Unit] = []
	for y in range(f.y, f.y + s.y):
		for x in range(f.x, f.x + s.x):
			var id := map.unit_at[map.idx(x, y)] if map.in_bounds(x, y) else 0
			var e: Entity = world.get_entity(id) if (id != 0 and id != u.id) else null
			if e != null and not out.has(e):
				out.append(e as Unit)
	return out


## Schickt Blockierer auf die nächsten freien Felder außerhalb des Fußabdrucks.
func clear_footprint(u: Unit, blocking: Array[Unit]) -> void:
	var map := world.map
	var f := footprint(u)
	var s := footprint_size(u)
	var inside := func(i: int) -> bool:
		var x := i % map.w
		var y := i / map.w
		return x >= f.x and x < f.x + s.x and y >= f.y and y < f.y + s.y
	for b in blocking:
		var tile := Navigation.nearest_free_tile(world, b.x, b.y, b.move_class, 6, inside)
		if tile < 0:
			continue
		var c := map.tile_center(tile)
		b.order = Order.new(Orders.MOVE, c.x, c.y)
		b.target_id = 0
		Navigation.set_destination(world, b, tile)


## Entfaltet eine entfaltbare Einheit. Eigene Einheiten im Fußabdruck werden zuerst zur Seite geschickt;
## die Einheit versucht es danach erneut (OrderSystem), bis frei oder sie aufgibt.
## Liefert, ob die Anfrage angenommen wurde.
func deploy(player: int, id: int, attempt: int = 0) -> bool:
	var e := world.get_entity(id)
	if e == null or e.dead or e.is_building:
		return false
	var u := e as Unit
	if u.owner != player or u.def.get("special") != "deploy":
		return false
	if u.next_tile >= 0 or u.nav != null:
		Navigation.halt_nav(u)
		var o := Order.new(Orders.DEPLOY)
		o.wait = 0.0
		o.attempt = attempt
		u.order = o
		return true
	var blocking: Array[Unit] = []
	var ok := can_deploy(u)
	if ok:
		blocking = blockers(u)
	if not ok or attempt > DEPLOY_CLEAR_ATTEMPTS:
		u.order = null
		world.emit(Protocol.Event.DEPLOY_FAILED, { "owner": player })
		return false
	if blocking.size() > 0:
		clear_footprint(u, blocking)
		var o2 := Order.new(Orders.DEPLOY)
		o2.wait = DEPLOY_CLEAR_WAIT
		o2.attempt = attempt + 1
		u.order = o2
		return true
	var f := footprint(u)
	world.despawn(u)
	var b := world.add_building(u.def["deploysTo"], player, f.x, f.y, false)
	world.emit(Protocol.Event.DEPLOYED, { "owner": player, "id": b.id, "x": b.x, "y": b.y })
	return true
