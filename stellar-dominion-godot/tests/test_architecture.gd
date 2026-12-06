extends TestCase
## Schichtenregeln (siehe CLAUDE.md): app ► ui ► gfx ► data, ui ► sim ► data, audio ► data.
## Geprüft wird über die `class_name`-Verwendung in den Skripten; Kommentare und Strings zählen nicht.

const ROOT := "res://scripts"
## Erlaubte Abhängigkeiten je Schicht (außer sich selbst). gfx liest das Read-Model (Entities, GameMap, SimView);
## Sim-Internes bleibt für gfx/ui/app gesperrt (test_ui_and_app_reach_sim_only_through_api).
const ALLOWED := {
	"data": [],
	"sim": ["data"],
	"gfx": ["data", "sim"],
	"audio": ["data"],
	"ui": ["data", "sim", "gfx"],
	"app": ["data", "sim", "gfx", "audio", "ui"],
}
## Für ui/app tabu: alles Sim-Interne. Erlaubt bleiben SimView, SimulationApi, Sim und die Read-Model-Typen.
const SIM_INTERNAL_DIRS := ["systems", "ai", "commands", "setup", "core", "path"]
const FORBIDDEN_IN_SIM := ["randf(", "randi(", "randf_range(", "randi_range(", "randomize(", "Time.get_", "OS.", "Engine.",
	"FileAccess", "DirAccess", "get_tree", "extends Node", "print(", "preload(", "load("]
## gfx und audio lesen nur das Read-Model: kein Sim-Schritt, kein Befehl, kein Ereignis-Abholen (Determinismus).
const FORBIDDEN_IN_READERS := [".step(", ".issue(", ".drain_events("]
## Der Autoload `App` und der Startknoten sind nur der app-Schicht bekannt.
const APP_ONLY_IDENTIFIERS := ["App", "Boot"]
## gfx und audio sehen die Sim nur lesend: `SimView` ja, `SimulationApi` (Takt/Befehle/Ereignisse) nie.
## (`ShotDirector` und `GameSession` liegen in app/ui und treiben die Sim; sie sind nicht betroffen.)
const SIM_CONTROL_TYPES := ["SimulationApi"]


func _scripts(dir: String) -> Array[String]:
	var out: Array[String] = []
	for f in DirAccess.get_files_at(dir):
		if f.ends_with(".gd"):
			out.append(dir.path_join(f))
	for d in DirAccess.get_directories_at(dir):
		out.append_array(_scripts(dir.path_join(d)))
	return out


## Quelltext ohne Kommentare und Zeichenketten.
func _code(path: String) -> String:
	var lines := PackedStringArray()
	for line in FileAccess.get_file_as_string(path).split("\n"):
		var s := line
		var h := s.find("#")
		# '#' innerhalb von Zeichenketten kommt in diesem Projekt nicht vor (Farben stehen als Color(...)).
		if h >= 0:
			s = s.substr(0, h)
		lines.append(s)
	var text := "\n".join(lines)
	var re := RegEx.create_from_string("\"[^\"\\n]*\"")
	return re.sub(text, "\"\"", true)


## class_name → [Schicht, Unterordner] aller Skripte.
func _class_index() -> Dictionary:
	var index := {}
	for layer: String in ALLOWED:
		for path in _scripts(ROOT.path_join(layer)):
			for line in FileAccess.get_file_as_string(path).split("\n"):
				if line.begins_with("class_name "):
					var parts := path.trim_prefix(ROOT + "/").split("/")
					index[line.get_slice(" ", 1).strip_edges()] = [parts[0], parts[1] if parts.size() > 2 else ""]
					break
	return index


func test_layer_dependencies() -> void:
	var index := _class_index()
	check(index.size() > 20, "Klassenindex gefüllt (%d)" % index.size())
	for layer: String in ALLOWED:
		var allowed: Array = ALLOWED[layer]
		for path in _scripts(ROOT.path_join(layer)):
			var code := _code(path)
			for cls: String in index:
				var info: Array = index[cls]
				if info[0] == layer or allowed.has(info[0]):
					continue
				if _uses(code, cls):
					check(false, "%s (Schicht %s) benutzt %s aus Schicht %s" % [path, layer, cls, info[0]])


func test_ui_and_app_reach_sim_only_through_api() -> void:
	var index := _class_index()
	for layer in ["ui", "app", "gfx"]:
		for path in _scripts(ROOT.path_join(layer)):
			var code := _code(path)
			for cls: String in index:
				var info: Array = index[cls]
				if info[0] != "sim":
					continue
				if SIM_INTERNAL_DIRS.has(info[1]) or cls == "SimWorld":
					if _uses(code, cls):
						check(false, "%s greift auf Sim-Internes zu: %s" % [path, cls])


func test_sim_is_deterministic_by_construction() -> void:
	for path in _scripts(ROOT.path_join("sim")):
		var code := _code(path)
		for token: String in FORBIDDEN_IN_SIM:
			var re := RegEx.create_from_string("(?<![A-Za-z0-9_.])" + RegEx.create_from_string("[.()]").sub(token, "\\$0", true))
			check(re.search(code) == null, "%s: nicht deterministisch/seiteneffektbehaftet (%s)" % [path, token])


func _uses(code: String, cls: String) -> bool:
	var re := RegEx.create_from_string("(?<![A-Za-z0-9_])%s(?![A-Za-z0-9_])" % cls)
	return re.search(code) != null


func test_every_script_folder_has_a_layer_rule() -> void:
	for d in DirAccess.get_directories_at(ROOT):
		check(ALLOWED.has(d), "scripts/%s hat keine Schichtregel in ALLOWED" % d)


func test_readers_do_not_drive_the_sim() -> void:
	for layer in ["gfx", "audio"]:
		for path in _scripts(ROOT.path_join(layer)):
			var code := _code(path)
			for token: String in FORBIDDEN_IN_READERS:
				# ShotDirector lebt in app; hier nur gfx/audio. `world.step` etc. wären ein Eingriff in die Sim.
				check(not code.contains(token), "%s (Schicht %s) ruft %s auf" % [path, layer, token])


func test_gfx_and_audio_see_only_the_read_view() -> void:
	for layer in ["gfx", "audio"]:
		for path in _scripts(ROOT.path_join(layer)):
			var code := _code(path)
			for cls: String in SIM_CONTROL_TYPES:
				check(not _uses(code, cls), "%s (Schicht %s) benutzt %s statt SimView" % [path, layer, cls])


func test_app_singletons_are_only_used_in_app() -> void:
	for layer in ["data", "sim", "gfx", "audio", "ui"]:
		for path in _scripts(ROOT.path_join(layer)):
			var code := _code(path)
			for ident: String in APP_ONLY_IDENTIFIERS:
				check(not _uses(code, ident), "%s (Schicht %s) benutzt %s aus app" % [path, layer, ident])
