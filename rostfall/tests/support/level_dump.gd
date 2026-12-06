class_name LevelDump
extends RefCounted
## Wandelt ein Level in das JSON-Format der Golden-Dumps (aus der gelöschten JS-Version, siehe tests/golden/README.md).

static func of(L: Level) -> Dictionary:
	var tiles: Array = []
	var variant: Array = []
	for i in L.w * L.h:
		tiles.append(L.tiles[i])
		variant.append(L.variant[i])
	var stairs := {}
	for k in L.stairs:
		stairs[k] = L.stairs[k].duplicate()
	var props: Array = []
	for p in L.props:
		props.append(p.duplicate())
	var lights: Array = []
	for l in L.lights:
		lights.append(l.duplicate())
	var items: Array = []
	for it in L.items:
		var item: Dictionary = it["item"].duplicate()
		item.erase("uid")
		items.append({"x": it["x"], "y": it["y"], "item": item})
	var actors: Array = []
	for a in L.actors:
		actors.append(actor(a))
	return {
		"id": L.id, "name": L.name, "biome": L.biome, "w": L.w, "h": L.h, "depth": L.depth, "seed": L.seed_value,
		"areaLevel": L.area_level, "floorName": L.floor_name if L.floor_name != "" else null,
		"nextId": L.next_id, "spawn": {"x": L.spawn.x, "y": L.spawn.y}, "stairs": stairs, "zones": L.zones.duplicate(true),
		"meta": L.meta.duplicate(true), "tiles": tiles, "variant": variant,
		"props": props, "lights": lights, "items": items, "actors": actors,
	}


## Teilmenge der Akteursfelder wie ACTOR_KEYS im Export; nur Felder, die in JS gesetzt waren (nicht undefined).
static func actor(a: Actor) -> Dictionary:
	var d := {
		"id": a.id, "kind": a.kind, "name": a.name, "sprite": a.sprite, "x": a.x, "y": a.y, "level": a.level, "hp": a.hp, "maxHp": a.max_hp,
		"speed": a.speed, "energy": a.energy, "armor": a.armor, "acc": a.acc, "dodge": a.dodge, "dmg": a.dmg, "range": a.range,
		"robot": a.robot, "element": a.element, "facing": a.facing,
	}
	if a.kind == "enemy":
		d["tpl"] = a.tpl
		d["flying"] = a.flying
		d["boss"] = a.boss
		d["big"] = a.big
		d["state"] = a.state
		d["home"] = {"x": a.home.x, "y": a.home.y}
		d["aiCd"] = a.ai_cd
		d["minions"] = a.minions
	if a.kind == "npc":
		d["npc"] = a.npc
		d["color"] = a.color
	return d
