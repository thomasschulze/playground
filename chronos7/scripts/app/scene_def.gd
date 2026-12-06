class_name SceneDef
extends RefCounted
## A location the player can stand in: its id, display name and hotspot behaviour.
## Ids look like "area.room" (or just "area"); the presentation maps them to room scenes.

var id: String
var name: String
var hotspots: Array[HotspotDef] = []


func _init(id_: String, name_: String, hotspot_specs: Array) -> void:
	id = id_
	name = name_
	for spec in hotspot_specs:
		hotspots.append(spec if spec is HotspotDef else HotspotDef.make(spec))


func hotspot(hotspot_id: String) -> HotspotDef:
	for candidate in hotspots:
		if candidate.id == hotspot_id:
			return candidate
	return null


## The area part of the id ("burg" for "burg.hof").
var area: String:
	get: return id.get_slice(".", 0)
