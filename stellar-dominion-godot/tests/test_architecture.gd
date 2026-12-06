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
## Unterpakete von `ui` und welche anderen Unterpakete sie kennen dürfen (kleinste azyklische Ordnung, die zum Code passt):
## `ports` (Schnittstellen und Parameterklassen) und `common` (Layout, Frames, Hintergründe, Hilfetexte) sind Blätter;
## `widgets` und `input` kennen nur `ports`; `game` (Spielmodell, Seitenleiste, Pausenmenü) baut auf allem darunter auf;
## `scenes` (Szenen, `Services`) kennt alles.
const UI_PACKAGES := {
	"ports": [],
	"common": [],
	"widgets": ["ports"],
	"input": ["ports"],
	"game": ["ports", "common", "widgets", "input"],
	"scenes": ["ports", "common", "widgets", "input", "game"],
}
## Unterordner von `scripts/sim` und welche anderen Unterordner sie kennen dürfen (azyklisch, kleinste Ordnung, die zum Code passt):
## `core` (Bits, RNG, Geometrie, Rauschen, stabile Sortierung) und `entities` (Read-Model-Datentypen) sind Blätter;
## `map` baut auf `core`, `path` (Wegfindung) auf `map`; `systems` (Regeln je Tick) nutzt `core` und `entities`;
## `commands` und `ai` setzen auf `systems` auf; `setup` (Karten- und Missionsaufbau, Optionen) kennt alles bis auf `commands`.
## Die Wurzel von `scripts/sim` (`Sim`, `SimView`, `SimulationApi`, `SimWorld`) steht über allen Unterordnern (sie kennt alle).
const SIM_PACKAGES := {
	"core": [],
	"entities": [],
	"map": ["core"],
	"path": ["core", "map"],
	"systems": ["core", "entities"],
	"commands": ["core", "entities", "systems"],
	"ai": ["core", "entities", "systems"],
	"setup": ["core", "entities", "map", "path", "systems", "ai"],
}
## Einzige Klasse der Wurzel, die Unterordner kennen dürfen: `SimWorld` ist die Aggregatwurzel (hält Karte, Entities und Systeme,
## die ihrerseits die Welt bekommen). `Sim`, `SimView` und `SimulationApi` sind die Fassade darüber.
const SIM_HUB_CLASSES := ["SimWorld"]
## Das Entwicklungswerkzeug liegt in `scripts/app/dev` (aus dem Export ausgeschlossen); nur dort darf `ShotDirector` benannt werden.
const DEV_DIR := "res://scripts/app/dev"
const DEV_CLASSES := ["ShotDirector"]
## Der Autoload `App` und der Startknoten sind nur der app-Schicht bekannt.
const APP_ONLY_IDENTIFIERS := ["App", "Boot"]
## gfx und audio sehen die Sim nur lesend: `SimView` ja, `SimulationApi` (Takt/Befehle/Ereignisse) nie.
## (`ShotDirector` und `GameSession` liegen in app/ui und treiben die Sim; sie sind nicht betroffen.)
const SIM_CONTROL_TYPES := ["SimulationApi"]
## `SimulationApi` (Takt, Befehle, Ereignisse) kennen in ui/app nur die Sitzung und das Entwicklungswerkzeug;
## alle anderen sehen `SimView`.
const SIM_CONTROL_OWNERS := ["res://scripts/ui/game/game_session.gd"]


func _scripts(dir: String) -> Array[String]:
	var out: Array[String] = []
	for f in DirAccess.get_files_at(dir):
		if f.ends_with(".gd"):
			out.append(dir.path_join(f))
	for d in DirAccess.get_directories_at(dir):
		out.append_array(_scripts(dir.path_join(d)))
	return out


## Quelltext ohne Kommentare und Zeichenketten (Zeichen für Zeichen gelesen: `#` in Zeichenketten bleibt Text,
## `"` in Kommentaren öffnet keine Zeichenkette).
func _code(path: String) -> String:
	var lines := PackedStringArray()
	for line in FileAccess.get_file_as_string(path).split("\n"):
		lines.append(_strip_line(line))
	return "\n".join(lines)


func _strip_line(line: String) -> String:
	var out := ""
	var quote := ""
	var i := 0
	while i < line.length():
		var c := line[i]
		if quote.is_empty():
			if c == "#":
				break
			if c == "\"" or c == "'":
				quote = c
				out += "\""
			else:
				out += c
		elif c == "\\":
			i += 1
		elif c == quote:
			quote = ""
			out += "\""
		i += 1
	return out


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


func test_only_the_session_drives_the_sim_in_ui_and_app() -> void:
	for layer in ["ui", "app"]:
		for path in _scripts(ROOT.path_join(layer)):
			if SIM_CONTROL_OWNERS.has(path) or path.begins_with(DEV_DIR):
				continue
			var code := _code(path)
			for cls: String in SIM_CONTROL_TYPES:
				check(not _uses(code, cls), "%s benutzt %s; nur die Sitzung (GameSession) treibt die Sim" % [path, cls])


func test_code_filter_handles_comments_and_strings() -> void:
	check_equal(_strip_line("var a := 1 # Kommentar mit \"Text\""), "var a := 1 ", "Kommentar entfällt samt Anführungszeichen")
	check_equal(_strip_line("var s := \"a # b\" + x"), "var s := \"\" + x", "'#' in Zeichenkette ist kein Kommentar")
	check_equal(_strip_line("var s := 'it\\'s' # c"), "var s := \"\" ", "Escape in Zeichenkette")
	check_equal(_strip_line("x.step() # \"nur Text\""), "x.step() ", "Code vor dem Kommentar bleibt")


func test_app_singletons_are_only_used_in_app() -> void:
	for layer in ["data", "sim", "gfx", "audio", "ui"]:
		for path in _scripts(ROOT.path_join(layer)):
			var code := _code(path)
			for ident: String in APP_ONLY_IDENTIFIERS:
				check(not _uses(code, ident), "%s (Schicht %s) benutzt %s aus app" % [path, layer, ident])


func test_ui_subpackages_follow_the_matrix() -> void:
	var index := _class_index()
	for sub: String in UI_PACKAGES:
		var seen := 0
		for path in _scripts(ROOT.path_join("ui").path_join(sub)):
			seen += 1
			var code := _code(path)
			var allowed: Array = UI_PACKAGES[sub]
			for cls: String in index:
				var info: Array = index[cls]
				if info[0] != "ui" or info[1] == sub or allowed.has(info[1]):
					continue
				if _uses(code, cls):
					check(false, "%s (ui/%s) benutzt %s aus ui/%s (erlaubt: %s)" % [path, sub, cls, info[1], allowed])
		check(seen > 0, "ui/%s enthält Skripte" % sub)


func test_ui_subpackage_matrix_is_acyclic_and_complete() -> void:
	for d in DirAccess.get_directories_at(ROOT.path_join("ui")):
		check(UI_PACKAGES.has(d), "scripts/ui/%s hat keine Regel in UI_PACKAGES" % d)
	for sub: String in UI_PACKAGES:
		check(DirAccess.dir_exists_absolute(ROOT.path_join("ui").path_join(sub)), "UI_PACKAGES: ui/%s existiert nicht" % sub)
		# Erreichbar von sub aus darf sub selbst nie sein (Zyklenfreiheit).
		var stack: Array = (UI_PACKAGES[sub] as Array).duplicate()
		var visited := {}
		while not stack.is_empty():
			var next: String = stack.pop_back()
			check(next != sub, "Zyklus in UI_PACKAGES über ui/%s" % sub)
			if visited.has(next):
				continue
			visited[next] = true
			stack.append_array(UI_PACKAGES.get(next, []))


func test_sim_subpackages_follow_the_matrix() -> void:
	var index := _class_index()
	for sub: String in SIM_PACKAGES:
		var seen := 0
		for path in _scripts(ROOT.path_join("sim").path_join(sub)):
			seen += 1
			var code := _code(path)
			var allowed: Array = SIM_PACKAGES[sub]
			for cls: String in index:
				var info: Array = index[cls]
				if info[0] != "sim" or info[1] == sub or allowed.has(info[1]) or SIM_HUB_CLASSES.has(cls):
					continue
				if _uses(code, cls):
					check(false, "%s (sim/%s) benutzt %s aus sim/%s (erlaubt: %s)" % [path, sub, cls, info[1], allowed])
		check(seen > 0, "sim/%s enthält Skripte" % sub)


func test_sim_subpackage_matrix_is_acyclic_and_complete() -> void:
	for d in DirAccess.get_directories_at(ROOT.path_join("sim")):
		check(SIM_PACKAGES.has(d), "scripts/sim/%s hat keine Regel in SIM_PACKAGES" % d)
	for sub: String in SIM_PACKAGES:
		check(DirAccess.dir_exists_absolute(ROOT.path_join("sim").path_join(sub)), "SIM_PACKAGES: sim/%s existiert nicht" % sub)
		var stack: Array = (SIM_PACKAGES[sub] as Array).duplicate()
		var visited := {}
		while not stack.is_empty():
			var next: String = stack.pop_back()
			check(SIM_PACKAGES.has(next), "SIM_PACKAGES: sim/%s verweist auf unbekanntes Paket %s" % [sub, next])
			check(next != sub, "Zyklus in SIM_PACKAGES über sim/%s" % sub)
			if visited.has(next):
				continue
			visited[next] = true
			stack.append_array(SIM_PACKAGES.get(next, []))
	for cls: String in SIM_HUB_CLASSES:
		check(_class_index().has(cls) and _class_index()[cls][1] == "", "Hub-Klasse %s liegt in der Wurzel von scripts/sim" % cls)


func test_dev_tools_are_not_part_of_the_game() -> void:
	var presets := FileAccess.get_file_as_string("res://export_presets.cfg")
	check(presets.contains("scripts/app/dev/*"), "export_presets.cfg schließt scripts/app/dev vom Export aus")
	var all: Array[String] = []
	for layer in ["scripts", "tests"]:
		all.append_array(_scripts("res://" + layer))
	for path in all:
		if path.begins_with(DEV_DIR):
			continue
		var code := _code(path)
		for cls: String in DEV_CLASSES:
			check(not _uses(code, cls), "%s benennt das Entwicklungswerkzeug %s direkt (nur dynamisch über den Pfad laden)" % [path, cls])
