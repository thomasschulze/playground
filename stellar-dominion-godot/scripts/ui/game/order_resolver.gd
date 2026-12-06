class_name OrderResolver
extends RefCounted
## Übersetzt „was liegt unter dem Zeiger“ + „was ist ausgewählt“ in einen Kontextbefehl: Zeigerart und die Sim-Befehle
## eines Linksklicks (Port von ui/game/OrderResolver.js). Reine Entscheidungslogik, verändert die Welt nie.
## Regeln fragt sie bei der Sim ab (`can_attack`, `can_enter`, `can_deploy`, `are_enemies`), nie bei sich selbst.


## Gebäude? (Entities tragen `kind`: `&"unit"` / `&"building"`.)
static func is_building(e: Entity) -> bool:
	return e != null and e.kind == &"building"


static func _special(e: Entity) -> Variant:
	return UnitDefs.UNITS.get(e.type, {}).get("special")


static func _ids(units: Array[Unit]) -> Array[int]:
	var ids: Array[int] = []
	for u in units:
		ids.append(u.id)
	return ids


## Kontextbefehl für Linksklick. `units`: ausgewählte eigene Einheiten, `target`: sichtbare Entity unter dem Zeiger
## (oder null), `tile`: Zeigerposition in Tile-Koordinaten.
static func resolve_order(world: SimulationApi, player: int, units: Array[Unit], target: Entity, tile: Vector2) -> ContextOrder:
	if units.is_empty():
		return ContextOrder.select_entity(target) if target != null else ContextOrder.none()
	var ids := _ids(units)

	if target != null and target.owner == player:
		if not is_building(target):
			if units.size() == 1 and units[0].id == target.id and _special(target) == "deploy":
				if world.can_deploy(target.id):
					return ContextOrder.with_command(&"deploy", { "type": Protocol.Command.DEPLOY, "id": target.id }, &"move")
				return ContextOrder.none(&"nope")
			return ContextOrder.select_entity(target)
		for u in units:
			if world.can_enter(u.id, target.id):
				return ContextOrder.with_command(&"enter", { "type": Protocol.Command.ENTER, "ids": ids, "targetId": target.id }, &"move")
		return ContextOrder.select_entity(target)

	if target != null and world.are_enemies(player, target.owner):
		var capture := false
		if is_building(target):
			for u in units:
				if world.can_enter(u.id, target.id):
					capture = true
					break
		if capture:
			return ContextOrder.with_command(&"enter", { "type": Protocol.Command.ATTACK, "ids": ids, "targetId": target.id }, &"attack")
		for u in units:
			if world.can_attack(u.id, target.id):
				return ContextOrder.with_command(&"attack", { "type": Protocol.Command.ATTACK, "ids": ids, "targetId": target.id }, &"attack")
		return ContextOrder.none(&"nope")

	if target != null:
		return ContextOrder.select_entity(target) # verbündete Entity

	var map := world.map
	if tile.x < 0.0 or tile.y < 0.0 or tile.x >= map.w or tile.y >= map.h:
		return ContextOrder.none(&"nope")
	var tx := floori(tile.x)
	var ty := floori(tile.y)
	var has_resource := map.resource[ty * map.w + tx] > 0 and world.is_explored(player, tx, ty)
	if has_resource:
		for u in units:
			if _special(u) == "harvest":
				return ContextOrder.with_command(&"harvest", { "type": Protocol.Command.HARVEST, "ids": ids, "x": tile.x, "y": tile.y }, &"move")
	return ContextOrder.with_command(&"move", { "type": Protocol.Command.MOVE, "ids": ids, "x": tile.x, "y": tile.y }, &"move")


## Angriffsbewegung: Bodenklicks werden zu `attackMove`, Feinde wie im Normalfall.
static func resolve_attack_move(world: SimulationApi, player: int, units: Array[Unit], target: Entity, tile: Vector2) -> ContextOrder:
	if units.is_empty():
		return ContextOrder.none(&"nope")
	if target != null and world.are_enemies(player, target.owner):
		return resolve_order(world, player, units, target, tile)
	var map := world.map
	if tile.x < 0.0 or tile.y < 0.0 or tile.x >= map.w or tile.y >= map.h:
		return ContextOrder.none(&"nope")
	return ContextOrder.with_command(&"attack", { "type": Protocol.Command.ATTACK_MOVE, "ids": _ids(units), "x": tile.x, "y": tile.y }, &"attack")
