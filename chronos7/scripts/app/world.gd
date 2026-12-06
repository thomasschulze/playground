class_name World
extends RefCounted
## Static game content: scenes, items and combinations, validated on construction.

var _scenes: Dictionary = {}  # id -> SceneDef
var _items: Dictionary = {}  # id -> ItemDef
var _combinations: Array[Combination] = []
var _dialog_handlers: Dictionary = {}
var errors: Array[String] = []


func _init(content: GameContent) -> void:
	for scene in content.scenes:
		_scenes[scene.id] = scene
	for item in content.items:
		_items[item.id] = item
	_combinations = content.combinations
	_dialog_handlers = content.dialog_handlers
	_validate(content)
	for error in errors:
		push_error(error)


func has_scene(id: String) -> bool:
	return _scenes.has(id)


func scene(id: String) -> SceneDef:
	assert(_scenes.has(id), "Unbekannte Szene: %s" % id)
	return _scenes.get(id)


func scene_ids() -> Array:
	return _scenes.keys()


func item(id: String) -> ItemDef:
	assert(_items.has(id), "Unbekannter Gegenstand: %s" % id)
	return _items.get(id)


func combination(a: String, b: String) -> Combination:
	for candidate in _combinations:
		if candidate.matches(a, b):
			return candidate
	return null


func dialog_handler(signal_name: String) -> Callable:
	return _dialog_handlers.get(signal_name, Callable())


func _validate(content: GameContent) -> void:
	_require_scene(content.start_scene_id, "Startszene")
	if not content.ending_scene_id.is_empty():
		_require_scene(content.ending_scene_id, "Endszene")
	for destination in content.destinations:
		if not destination.arrival_scene_id.is_empty():
			_require_scene(destination.arrival_scene_id, "Ankunftsszene von %s" % destination.id)
	for scene_def: SceneDef in _scenes.values():
		var seen := {}
		for h in scene_def.hotspots:
			var where := "Hotspot %s in %s" % [h.id, scene_def.id]
			if seen.has(h.id):
				errors.append("Doppelter %s" % where)
			seen[h.id] = true
			if int(h.is_exit) + int(h.use != null) + int(h.is_pick_up) > 1:
				errors.append("%s: exit, use und pick_up schließen sich aus" % where)
			if h.is_pick_up:
				_require_item(h.pick_up_item, where)
			if h.exit is String:
				_require_scene(h.exit, where)
			for item_id in h.use_with:
				_require_item(item_id, where)
			if h.accepts_item.is_valid() != h.on_accepted_item.is_valid():
				errors.append("%s: accepts_item und on_accepted_item nur gemeinsam" % where)
	for c in _combinations:
		for id in [c.first_id, c.second_id, c.result_id]:
			if not id.is_empty():
				_require_item(id, "Kombination")


func _require_scene(id: String, where: String) -> void:
	if not _scenes.has(id):
		errors.append("%s: unbekannte Szene '%s'" % [where, id])


func _require_item(id: String, where: String) -> void:
	if not _items.has(id):
		errors.append("%s: unbekannter Gegenstand '%s'" % [where, id])
