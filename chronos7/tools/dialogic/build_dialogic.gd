extends SceneTree
## Generates the Dialogic characters (.dch) and registers characters + timelines in project.godot.
##   godot --headless --path . -s tools/dialogic/build_dialogic.gd
## Timelines (.dtl) are plain text and edited by hand (or in the Dialogic editor).

const CHAR_DIR := "res://content/dialogic/characters"
const TIMELINE_DIR := "res://content/dialogic/timelines"
const CHARACTERS := {
	"zeitler": {"name": "Prof. Zeitler", "color": "ffc65a", "description": "Erfinderin von CHRONOS-7."},
	"wache": {"name": "Wache", "color": "e07850", "description": "Durchnässter Burgwächter, 1347."},
	"k7": {"name": "K-7", "color": "48cad2", "description": "Wartungsdrohne der Station, 2287."},
}


func _init() -> void:
	var chars := {}
	for id in CHARACTERS:
		var spec: Dictionary = CHARACTERS[id]
		var c := DialogicCharacter.new()
		c.display_name = spec["name"]
		c.color = Color(spec["color"])
		c.description = spec["description"]
		c.portraits = {}
		var path := "%s/%s.dch" % [CHAR_DIR, id]
		var f := FileAccess.open(path, FileAccess.WRITE)
		f.store_string(var_to_str(inst_to_dict(c)))
		f.close()
		chars[id] = path
	var timelines := {}
	for file in DirAccess.get_files_at(TIMELINE_DIR):
		if file.ends_with(".dtl"):
			timelines[file.get_basename()] = "%s/%s" % [TIMELINE_DIR, file]
	ProjectSettings.set_setting("dialogic/directories/dch_directory", chars)
	ProjectSettings.set_setting("dialogic/directories/dtl_directory", timelines)
	# Dialogic counts timeline visits in $TIMELINE.visited; without this default it logs an error per timeline.
	var variables: Dictionary = ProjectSettings.get_setting("dialogic/variables", {})
	variables.merge({"@CHARACTER": {}, "$TIMELINE": {}})
	variables["$TIMELINE"].merge({"visited": 0})
	ProjectSettings.set_setting("dialogic/variables", variables)
	var err := ProjectSettings.save()
	print("Dialogic: %d Figuren, %d Timelines registriert (%s)" % [chars.size(), timelines.size(), error_string(err)])
	quit(0 if err == OK else 1)
