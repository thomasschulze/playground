class_name RoomCatalog
extends RefCounted
## Maps scene ids to drop-in room directories and builds rooms from them:
## "lab" → assets/rooms/lab/lab/, "urwald.lichtung" → assets/rooms/urwald/lichtung/.

const ROOT := "res://assets/rooms"


static func dir_for(scene_id: String) -> String:
	var parts := scene_id.split(".")
	var area := parts[0]
	var room := parts[1] if parts.size() > 1 else parts[0]
	return "%s/%s/%s" % [ROOT, area, room]


static func path_for(scene_id: String) -> String:
	return RoomBuilder.manifest_path(dir_for(scene_id))


static func has_room(scene_id: String) -> bool:
	return FileAccess.file_exists(path_for(scene_id))


static func instantiate(scene_id: String) -> RoomView:
	return RoomBuilder.build(dir_for(scene_id))
