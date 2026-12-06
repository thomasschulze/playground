class_name ProductionSystem
extends RefCounted
## Produktionswarteschlangen, Gebäudeplatzierung, Bauanimation und Einheiten-Ausrollen.

const MAX_UNIT_QUEUE := 5
const CONSTRUCTION_TIME := 1.5
const PLACEMENT_RANGE := 4
const FUNDS_WARNING_THROTTLE := 10.0

## Erzeugergebäude → Kategorie (Umkehrung von PRODUCTION_CATEGORIES)
static var _producer_to_category: Dictionary = _build_producer_map()

var world: SimWorld


func _init(w: SimWorld) -> void:
	world = w


static func _build_producer_map() -> Dictionary:
	var m := {}
	for c: String in BuildingDefs.PRODUCTION_CATEGORIES:
		m[BuildingDefs.PRODUCTION_CATEGORIES[c]] = c
	return m


## Produktionskategorie eines baubaren Eintrags oder `&""`.
static func category_of(item: String) -> StringName:
	if BuildingDefs.BUILDINGS.has(item):
		return Protocol.Category.STRUCTURE
	var def: Dictionary = UnitDefs.UNITS.get(item, {})
	if not def.is_empty() and def.get("producedBy") != null:
		return StringName(_producer_to_category.get(def["producedBy"], ""))
	return &""


## Definition (Einheit oder Gebäude) eines Eintrags oder `{}`.
static func item_def(item: String) -> Dictionary:
	if BuildingDefs.BUILDINGS.has(item):
		return BuildingDefs.BUILDINGS[item]
	return UnitDefs.UNITS.get(item, {})


# ---------------------------------------------------------------- Abfragen

## Besitzt der Spieler mindestens ein fertiges Gebäude jeder Voraussetzung?
func prereqs_met(player_index: int, item: String) -> bool:
	var def := item_def(item)
	if def.is_empty():
		return false
	for t: String in def["prereq"]:
		if world.count_buildings(player_index, t, true) == 0:
			return false
	return true


func is_allowed(player_index: int, item: String) -> bool:
	if not world.players[player_index].tech_allows(item):
		return false
	var def := item_def(item)
	if def.is_empty():
		return false
	if BuildingDefs.BUILDINGS.has(item):
		return def.get("buildable", false) == true
	return def.get("producedBy") != null


## Strukturtypen (Voraussetzungen und Hersteller), die dem Spieler für den Eintrag noch fehlen.
func missing_structures(player_index: int, item: String) -> Array[String]:
	var def := item_def(item)
	var missing: Array[String] = []
	for t: String in def["prereq"]:
		if world.count_buildings(player_index, t, true) == 0:
			missing.append(t)
	var cat := category_of(item)
	var producer: String = BuildingDefs.PRODUCTION_CATEGORIES.get(String(cat), "")
	if producer != "" and world.count_buildings(player_index, producer, true) == 0 and not missing.has(producer):
		missing.push_front(producer)
	return missing


## Warum `item` gerade nicht eingereiht werden kann (BlockedBy-Wert) oder `&""`.
## Prüft weder die Missions-Techliste (is_allowed) noch Credits (werden beim Bauen bezahlt).
func blocked_by(player_index: int, item: String) -> StringName:
	if not missing_structures(player_index, item).is_empty():
		return Protocol.BlockedBy.PREREQUISITES
	var category := category_of(item)
	var q: ProductionQueue = world.players[player_index].queues[category]
	if category == Protocol.Category.STRUCTURE:
		return Protocol.BlockedBy.STRUCTURE_IN_PROGRESS if q.items.size() > 0 else &""
	return Protocol.BlockedBy.QUEUE_FULL if q.items.size() >= MAX_UNIT_QUEUE else &""


## Erlaubt durch die Mission und alle Strukturvoraussetzungen stehen.
func is_available(player_index: int, item: String) -> bool:
	return category_of(item) != &"" and is_allowed(player_index, item) and missing_structures(player_index, item).is_empty()


## Würde ein `build`-Befehl für den Eintrag jetzt angenommen?
func can_queue(player_index: int, item: String) -> bool:
	return category_of(item) != &"" and is_allowed(player_index, item) and blocked_by(player_index, item) == &""


## Schreibgeschützte Sicht auf eine Warteschlange (für KI-Planer): `{items, spent, ready, paused}`.
func queue_of(player_index: int, category: StringName) -> Dictionary:
	var q: ProductionQueue = world.players[player_index].queues[category]
	return { "items": q.items.duplicate(), "spent": q.spent, "ready": q.ready, "paused": q.paused }


## Seitenleistenmodell (siehe CONTRACT_GODOT.md `build_options`): ein `BuildOption` je erlaubtem Eintrag.
func build_options(player_index: int) -> Array[BuildOption]:
	var player := world.players[player_index]
	var out: Array[BuildOption] = []
	var items: Array = BuildingDefs.BUILDINGS.keys() + UnitDefs.UNITS.keys()
	for item: String in items:
		if not is_allowed(player_index, item):
			continue
		var def := item_def(item)
		var category := category_of(item)
		var q: ProductionQueue = player.queues[category]
		var o := BuildOption.new(item, category)
		o.display_name = def["name"]
		o.cost = int(def["cost"])
		o.description = String(def.get("desc", ""))
		o.power = int(def.get("power", 0))
		o.missing = missing_structures(player_index, item)
		o.prerequisites_met = o.missing.is_empty()
		o.blocked_by = blocked_by(player_index, item)
		o.can_queue = o.blocked_by == &""
		for x in q.items:
			if x == item:
				o.queued += 1
		var current := q.items.size() > 0 and q.items[0] == item
		o.progress = minf(1.0, q.spent / float(def["cost"])) if current else 0.0
		o.ready = category == Protocol.Category.STRUCTURE and current and q.ready
		o.paused = current and q.paused
		out.append(o)
	return out


## Kann Struktur `item` mit Ecke oben links bei (tx,ty) vom Spieler platziert werden?
func can_place(player_index: int, item: String, tx: int, ty: int) -> bool:
	var def: Dictionary = BuildingDefs.BUILDINGS.get(item, {})
	if def.is_empty():
		return false
	var size: Array = def["size"]
	var w := int(size[0])
	var h := int(size[1])
	if not world.map.footprint_free(tx, ty, w, h, Callable(), world.players[player_index].fog.explored):
		return false
	for u in world.units:
		if not u.dead and not u.is_air and not u.is_dropship and u.x >= tx and u.x < tx + w and u.y >= ty and u.y < ty + h:
			return false
	var is_wall := EntityClass.is_wall(def)
	for b in world.buildings:
		if b.dead or b.owner != player_index:
			continue
		if b.is_wall and not is_wall:
			continue
		var gap_x := maxi(maxi(b.tx - (tx + w), tx - (b.tx + b.w)), 0)
		var gap_y := maxi(maxi(b.ty - (ty + h), ty - (b.ty + b.h)), 0)
		if maxi(gap_x, gap_y) <= PLACEMENT_RANGE:
			return true
	return false


# ---------------------------------------------------------------- Befehle

## Reiht den Eintrag ein; liefert, ob das geklappt hat.
func queue(player_index: int, item: String) -> bool:
	if not can_queue(player_index, item):
		return false
	var category := category_of(item)
	var q: ProductionQueue = world.players[player_index].queues[category]
	q.items.append(item)
	if q.items.size() == 1:
		q.spent = 0.0
		q.ready = false
	world.emit(Protocol.Event.PRODUCTION_STARTED, { "owner": player_index, "item": item, "category": category })
	return true


## Bricht die zuletzt eingereihte Instanz von `item` ab (erstattet Ausgegebenes).
func cancel(player_index: int, item: String) -> bool:
	var category := category_of(item)
	if category == &"":
		return false
	var player := world.players[player_index]
	var q: ProductionQueue = player.queues[category]
	var idx := q.items.rfind(item)
	if idx < 0:
		return false
	if idx == 0:
		player.credits += q.spent
		q.spent = 0.0
		q.ready = false
		q.paused = false
	q.items.remove_at(idx)
	return true


## Platziert eine fertige Struktur; liefert das Gebäude oder null.
func place(player_index: int, item: String, tx: int, ty: int) -> Building:
	var q: ProductionQueue = world.players[player_index].queues[Protocol.Category.STRUCTURE]
	if not q.ready or q.items.is_empty() or q.items[0] != item:
		return null
	if not can_place(player_index, item, tx, ty):
		return null
	var b := world.add_building(item, player_index, tx, ty, false)
	q.items.remove_at(0)
	q.ready = false
	q.spent = 0.0
	world.stats[player_index].buildings_built += 1
	world.emit(Protocol.Event.BUILDING_PLACED, { "id": b.id, "entityType": b.type, "owner": player_index, "tx": tx, "ty": ty, "w": b.w, "h": b.h })
	return b


# ---------------------------------------------------------------- Update

func update(dt: float) -> void:
	for b in world.buildings:
		if b.dead:
			continue
		if b.def.has("produces"):
			b.producing = false  # Fabriken gehören uns; Reparaturplattformen dem EconomySystem
		if b.build_progress < 1.0:
			_construct(b, dt)
	for player in world.players:
		if player.defeated:
			continue
		for c in Protocol.CATEGORIES:
			_advance_queue(player, c, dt)


func _construct(b: Building, dt: float) -> void:
	b.build_progress = minf(1.0, b.build_progress + dt / CONSTRUCTION_TIME)
	if b.build_progress < 1.0:
		return
	world.emit(Protocol.Event.BUILDING_COMPLETED, { "id": b.id, "entityType": b.type, "owner": b.owner })
	world.structures_changed()
	if b.def.has("freeUnit"):
		spawn_from_building(b, b.def["freeUnit"])


func _advance_queue(player: PlayerState, category: StringName, dt: float) -> void:
	var q: ProductionQueue = player.queues[category]
	if q.items.is_empty():
		q.paused = false
		return
	if category == Protocol.Category.STRUCTURE and q.ready:
		return
	var producer_type: String = BuildingDefs.PRODUCTION_CATEGORIES[String(category)]
	var producers: Array[Building] = []
	for b in world.buildings:
		if not b.dead and b.owner == player.index and b.complete() and b.type == producer_type:
			producers.append(b)
	if producers.is_empty():
		q.paused = true
		return
	var item := q.items[0]
	var def := item_def(item)
	var cost := float(def["cost"])
	if q.spent < cost:
		var power := 1.0
		if player.power_used > player.power_produced:
			power = maxf(0.35, player.power_produced / maxf(1.0, player.power_used))
		var multi := minf(1.9, 1.0 + 0.3 * float(producers.size() - 1))
		var rate := (cost / float(def["buildTime"])) * power * multi
		var pay := minf(rate * dt, cost - q.spent)
		if player.credits >= pay:
			player.credits -= pay
			q.spent += pay
			q.paused = false
		else:
			q.paused = true
			if world.throttle("funds:%d" % player.index, FUNDS_WARNING_THROTTLE):
				world.emit(Protocol.Event.INSUFFICIENT_FUNDS, { "owner": player.index })
			return
	producers[0].producing = true
	if q.spent < cost - 1e-6:
		return
	q.spent = cost
	if category == Protocol.Category.STRUCTURE:
		q.ready = true
		world.emit(Protocol.Event.PRODUCTION_COMPLETED, { "owner": player.index, "item": item, "category": category })
		return
	var producer := producers[(world.tick + q.items.size()) % producers.size()]
	var unit := spawn_from_building(producer, item, true)
	if unit != null:
		q.items.remove_at(0)
		q.spent = 0.0
		world.emit(Protocol.Event.PRODUCTION_COMPLETED, { "owner": player.index, "item": item, "category": category })


## Schickt eine frisch ausgerollte Einheit einige Felder vom Gebäude weg, damit der Ausgang frei bleibt.
func send_to_rally(unit: Unit, b: Building) -> void:
	var map := world.map
	var spawn_tile := map.tile_index_at(unit.x, unit.y)
	var ang := atan2(unit.y - b.y, unit.x - b.x)
	var rally := Navigation.nearest_free_tile(world, unit.x + cos(ang) * 2.5, unit.y + sin(ang) * 2.5, unit.move_class, 3, func(i: int) -> bool: return i == spawn_tile)
	if rally < 0:
		return
	var r := map.tile_center(rally)
	unit.order = Order.new(Orders.MOVE, r.x, r.y)
	Navigation.set_destination(world, unit, rally)


## Rollt eine Einheit aus einem Gebäude (Ausgangsfeld oder nächstes freies) und schickt sie weg vom Ausgang.
## `count_as_built`: zählt in der unitsBuilt-Statistik des Besitzers.
func spawn_from_building(b: Building, type: String, count_as_built: bool = false) -> Unit:
	var def: Dictionary = UnitDefs.UNITS[type]
	var unit: Unit
	if EntityClass.is_air(def):
		unit = Spawning.spawn_unit_near(world, type, b.owner, b.x, b.y)
		var ax := b.x + world.rng.range_f(-1.5, 1.5)
		var ay := b.y + float(b.h) / 2.0 + 1.0 + world.rng.range_f(0.0, 1.0)
		Navigation.set_air_destination(unit, ax, ay)
	else:
		var exit: Array
		if b.def.has("exit"):
			exit = b.def["exit"]
		elif EntityClass.has_dock(b.def):
			exit = b.def["dock"]
		else:
			exit = [b.w / 2, b.h]
		unit = Spawning.spawn_unit_near(world, type, b.owner, float(b.tx) + float(exit[0]) + 0.5, float(b.ty) + float(exit[1]) + 0.5, 4)
		if unit == null:
			return null
		if not unit.is_harvester:
			send_to_rally(unit, b)
	unit.facing = PI / 2.0
	if count_as_built:
		world.stats[b.owner].units_built += 1
	world.emit(Protocol.Event.UNIT_SPAWNED, { "id": unit.id, "entityType": type, "owner": b.owner, "x": unit.x, "y": unit.y })
	return unit
