class_name SaveService
extends RefCounted
## Stores one autosave slot as JSON under user://. JSON.from_native/to_native keep Godot types
## (int stays int, typed arrays stay typed), so readers need no conversions.

const VERSION := 2

var _path: String


func _init(path := "user://chronos7_save.json") -> void:
	_path = path


func has_save() -> bool:
	return FileAccess.file_exists(_path)


func write(snapshot: Dictionary) -> void:
	var file := FileAccess.open(_path, FileAccess.WRITE)
	if file == null:
		push_warning("Spielstand konnte nicht gespeichert werden: %s" % error_string(FileAccess.get_open_error()))
		return
	file.store_string(JSON.stringify(JSON.from_native({"version": VERSION, "data": snapshot})))


## The stored snapshot, or an empty Dictionary when missing or unreadable.
func read() -> Dictionary:
	if not has_save():
		return {}
	var parsed: Variant = JSON.to_native(JSON.parse_string(FileAccess.get_file_as_string(_path)))
	if parsed is Dictionary and parsed.get("version", 0) is int and parsed["version"] == VERSION:
		return parsed.get("data", {})
	return {}


func erase() -> void:
	if has_save():
		DirAccess.remove_absolute(ProjectSettings.globalize_path(_path))
