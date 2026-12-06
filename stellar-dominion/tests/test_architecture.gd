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
## Reinheit: `sim` und `data` (generierte Tabellen und handgepflegte Schlüsselkonstanten) sind reine Rechen-/Datenschichten.
const PURE_LAYERS := ["sim", "data"]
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
## Unterordner von `gfx`: `kit` ist das Zeichenwerkzeug (Maler, Pixel-Font, Atlanten, Paletten, Planeten, Zeichenebene) und kennt weder
## `world` noch irgendeine Sim-Klasse (nur `data`); `world` (Weltansicht, Zeichner, Effekte, Minikarte, Nebel) zeichnet das Read-Model
## der Sim mit dem Werkzeug aus `kit`. Skripte direkt in `scripts/gfx` gibt es nicht.
const GFX_PACKAGES := {
	"kit": [],
	"world": ["kit"],
}
## gfx-Unterordner, die gar keine Sim-Klassen (Schicht `sim`) nennen dürfen.
const GFX_SIM_FREE_PACKAGES := ["kit"]
## Unterordner von `scripts/sim` und welche anderen Unterordner sie kennen dürfen (azyklisch, kleinste Ordnung, die zum Code passt):
## `core` (Bits, RNG, Geometrie, Rauschen, stabile Sortierung) und `entities` (Read-Model-Datentypen) sind Blätter;
## `map` baut auf `core`, `path` (Wegfindung) auf `map`; `systems` (Regeln je Tick) nutzt `core`, `entities` und über `world.map`/`world.pathfinder`
## auch `map` und `path` (die Typnamen `GameMap`/`Pathfinder` stehen dort nicht, die Abhängigkeit läuft über die Felder des `SimWorld`);
## `commands` und `ai` setzen auf `systems` auf (und erreichen `map`/`path` dadurch mittelbar); `setup` (Karten- und Missionsaufbau, Optionen) kennt alles bis auf `commands`.
## Die Wurzel von `scripts/sim` (`Sim`, `SimView`, `SimulationApi`, `SimWorld`) steht über allen Unterordnern (sie kennt alle).
const SIM_PACKAGES := {
	"core": [],
	"entities": [],
	"map": ["core"],
	"path": ["core", "map"],
	"systems": ["core", "entities", "map", "path"],
	"commands": ["core", "entities", "systems"],
	"ai": ["core", "entities", "systems"],
	"setup": ["core", "entities", "map", "path", "systems", "ai"],
}
## Einzige Klasse der Wurzel, die Unterordner kennen dürfen: `SimWorld` ist die Aggregatwurzel (hält Karte, Entities und Systeme,
## die ihrerseits die Welt bekommen). `Sim`, `SimView` und `SimulationApi` sind die Fassade darüber.
const SIM_HUB_CLASSES := ["SimWorld"]
## Positivliste: nur diese Unterordner dürfen `SimWorld` nennen; die Blätter `core`, `entities`, `map` und `path` nie.
const SIM_HUB_USERS := ["systems", "ai", "commands", "setup"]
## Das Entwicklungswerkzeug liegt in `scripts/app/dev` (aus dem Export ausgeschlossen); nur dort darf `ShotDirector` benannt werden.
## Die Befehlsform (`Protocol.Command.*` als Dictionary-Typ) steht nur in der Fabrik `Commands`; ausgewertet wird sie nur im `CommandHandler`.
const COMMAND_FORM_FILES := ["res://scripts/data/commands.gd", "res://scripts/data/protocol.gd", "res://scripts/sim/commands/command_handler.gd"]
const DEV_DIR := "res://scripts/app/dev"
const DEV_CLASSES := ["ShotDirector"]
## Der Autoload `App` und der Startknoten sind nur der app-Schicht bekannt.
const APP_ONLY_IDENTIFIERS := ["App", "Boot"]
## gfx und audio sehen die Sim nur lesend: `SimView` ja, `SimulationApi` (Takt/Befehle/Ereignisse) nie.
## (`ShotDirector` und `GameSession` liegen in app/ui und treiben die Sim; sie sind nicht betroffen.)
## `Sim` (Fassade mit `create_world`) gehört dazu: gfx/audio bauen keine Welt, ui/app nur die Sitzung.
const SIM_CONTROL_TYPES := ["SimulationApi", "Sim"]
## `SimulationApi` (Takt, Befehle, Ereignisse) und `Sim` (Weltbau) kennen in ui/app nur die Sitzung und das Entwicklungswerkzeug;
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


## Quelltext ohne Kommentare und Zeichenketten.
func _code(path: String) -> String:
	return _strip_source(FileAccess.get_file_as_string(path))


## Zeichen für Zeichen gelesen: `#` in Zeichenketten bleibt Text, `"` in Kommentaren öffnet keine Zeichenkette,
## Texte in dreifachen Anführungszeichen (auch über mehrere Zeilen, z. B. Shader-Quelltext) entfallen. Die Zeilenzahl bleibt erhalten.
func _strip_source(text: String) -> String:
	var out := ""
	var quote := ""  # "", einfaches oder dreifaches Anführungszeichen
	var i := 0
	while i < text.length():
		var c := text[i]
		if quote.is_empty():
			if c == "#":
				while i < text.length() and text[i] != "\n":
					i += 1
				continue
			if c == "\"" or c == "'":
				if text.substr(i, 3) == c.repeat(3):
					quote = c.repeat(3)
					i += 3
				else:
					quote = c
					i += 1
				out += "\""
				continue
			out += c
		elif c == "\n":
			out += c
			if quote.length() == 1:
				quote = ""  # unbeendete einfache Zeichenkette endet mit der Zeile
		elif c == "\\" and quote.length() == 1:
			i += 1
		elif text.substr(i, quote.length()) == quote:
			i += quote.length()
			quote = ""
			out += "\""
			continue
		i += 1
	return out


func _strip_line(line: String) -> String:
	return _strip_source(line)


## Regex für ein verbotenes Token: Punkt und Klammern sind Text, davor darf kein Namensbestandteil oder Punkt stehen
## (`preload(` ist nicht `load(`, `POS.` ist nicht `OS.`, `foo.load(` ist nicht `load(`).
func _token_regex(token: String) -> RegEx:
	var escaped := token.replace(".", "\\.").replace("(", "\\(").replace(")", "\\)")
	return RegEx.create_from_string("(?<![A-Za-z0-9_.])" + escaped)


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


func test_sim_and_data_are_deterministic_by_construction() -> void:
	var seen := 0
	for layer in PURE_LAYERS:
		for path in _scripts(ROOT.path_join(layer)):
			seen += 1
			var code := _code(path)
			for token: String in FORBIDDEN_IN_SIM:
				check(_token_regex(token).search(code) == null, "%s: nicht deterministisch/seiteneffektbehaftet (%s)" % [path, token])
	check(seen > 50, "Reinheitstest hat Skripte aus sim und data gesehen (%d)" % seen)


func _violates(snippet: String, token: String) -> bool:
	return _token_regex(token).search(_strip_source(snippet)) != null


func test_purity_detector_finds_violations_and_ignores_text() -> void:
	check(_violates("var t := OS.get_ticks_msec()", "OS."), "OS.get_ticks_msec() wird erkannt")
	check(_violates("\tprint(\"x\")", "print("), "print( wird erkannt")
	check(_violates("var r := randf()", "randf("), "randf( wird erkannt")
	check(_violates("x = Time.get_ticks_usec()", "Time.get_"), "Time.get_ wird erkannt")
	check(_violates("extends Node", "extends Node"), "extends Node wird erkannt")
	check(not _violates("# OS.get_ticks_msec() im Kommentar", "OS."), "Kommentar zählt nicht")
	check(not _violates("var s := \"print(OS.name)\"", "print("), "Zeichenkette zählt nicht")
	check(not _violates("var s := \"x\" # print(1)", "print("), "Kommentar nach Zeichenkette zählt nicht")
	check(not _violates("var p := POS.x + REPOS.y", "OS."), "POS. ist nicht OS.")
	check(not _violates("var a := foo.print(1)", "print("), "Methode gleichen Namens am Objekt ist nicht print(")
	check(not _violates("var a := OS_x(1)", "OS."), "Punkt im Token ist wörtlich, kein Platzhalter")
	check(_violates("var s := preload(\"res://a.gd\")", "preload("), "preload( wird erkannt")
	check(not _violates("var s := preload(\"res://a.gd\")", "load("), "preload( ist nicht load(")
	check(_violates("var s := load(\"res://a.gd\")", "load("), "load( wird erkannt")
	check(not _violates("var s := load(\"res://a.gd\")", "preload("), "load( ist nicht preload(")
	check(not _violates("var s := ResourceLoader.load(\"x\")", "load("), "Methodenaufruf am Objekt ist nicht load(")
	var multi := "var shader := \"\"\"\nprint(1)\nOS.name\n\"\"\"\nvar ok := 1"
	check(not _violates(multi, "print("), "Text in dreifachen Anführungszeichen zählt nicht")
	check(_violates(multi + "\nprint(2)", "print("), "Code nach dem mehrzeiligen Text wird wieder gelesen")
	check_equal(_strip_source(multi).count("\n"), multi.count("\n"), "Zeilenzahl bleibt erhalten")


func _uses(code: String, cls: String) -> bool:
	var re := RegEx.create_from_string("(?<![A-Za-z0-9_])%s(?![A-Za-z0-9_])" % cls)
	return re.search(code) != null


func test_every_script_folder_has_a_layer_rule() -> void:
	for d in DirAccess.get_directories_at(ROOT):
		check(ALLOWED.has(d), "scripts/%s hat keine Schichtregel in ALLOWED" % d)


func test_readers_do_not_drive_the_sim() -> void:
	var seen := 0
	for layer in ["gfx", "audio"]:
		for path in _scripts(ROOT.path_join(layer)):
			seen += 1
			var code := _code(path)
			for token: String in FORBIDDEN_IN_READERS:
				# ShotDirector lebt in app; hier nur gfx/audio. `world.step` etc. wären ein Eingriff in die Sim.
				check(not code.contains(token), "%s (Schicht %s) ruft %s auf" % [path, layer, token])
	check(seen > 30, "gfx/audio gescannt (%d Dateien)" % seen)


func test_gfx_and_audio_see_only_the_read_view() -> void:
	var seen := 0
	for layer in ["gfx", "audio"]:
		for path in _scripts(ROOT.path_join(layer)):
			seen += 1
			var code := _code(path)
			for cls: String in SIM_CONTROL_TYPES:
				check(not _uses(code, cls), "%s (Schicht %s) benutzt %s statt SimView" % [path, layer, cls])
	check(seen > 30, "gfx/audio gescannt (%d Dateien)" % seen)


func test_only_the_session_drives_the_sim_in_ui_and_app() -> void:
	var seen := 0
	for layer in ["ui", "app"]:
		for path in _scripts(ROOT.path_join(layer)):
			if SIM_CONTROL_OWNERS.has(path) or path.begins_with(DEV_DIR):
				continue
			seen += 1
			var code := _code(path)
			for cls: String in SIM_CONTROL_TYPES:
				check(not _uses(code, cls), "%s benutzt %s; nur die Sitzung (GameSession) treibt die Sim" % [path, cls])
	check(seen > 50, "ui/app gescannt (%d Dateien)" % seen)


func test_code_filter_handles_comments_and_strings() -> void:
	check_equal(_strip_line("var a := 1 # Kommentar mit \"Text\""), "var a := 1 ", "Kommentar entfällt samt Anführungszeichen")
	check_equal(_strip_line("var s := \"a # b\" + x"), "var s := \"\" + x", "'#' in Zeichenkette ist kein Kommentar")
	check_equal(_strip_line("var s := 'it\\'s' # c"), "var s := \"\" ", "Escape in Zeichenkette")
	check_equal(_strip_line("x.step() # \"nur Text\""), "x.step() ", "Code vor dem Kommentar bleibt")
	check_equal(_strip_source("a(\"\"\"x\ny # z\n\"\"\") + b"), "a(\"\n\n\") + b", "mehrzeiliger Text in dreifachen Anführungszeichen entfällt")
	check_equal(_strip_source("var s := 'a\"\"\"b' # c\nx"), "var s := \"\" \nx", "dreifache Anführungszeichen in einfacher Zeichenkette öffnen nichts")


func test_app_singletons_are_only_used_in_app() -> void:
	var seen := 0
	for layer in ["data", "sim", "gfx", "audio", "ui"]:
		for path in _scripts(ROOT.path_join(layer)):
			seen += 1
			var code := _code(path)
			for ident: String in APP_ONLY_IDENTIFIERS:
				check(not _uses(code, ident), "%s (Schicht %s) benutzt %s aus app" % [path, layer, ident])
	check(seen > 200, "alle Schichten außer app gescannt (%d Dateien)" % seen)
	check(_uses("x = App.settings", "App") and not _uses("x = Apple.settings", "App"), "Namenserkennung trennt App von Apple")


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


## Verstöße einer gfx-Quelle (ohne Kommentare/Zeichenketten) im Paket `sub` gegen `GFX_PACKAGES` und `GFX_SIM_FREE_PACKAGES`.
func _gfx_violations(code: String, sub: String, index: Dictionary) -> Array[String]:
	var out: Array[String] = []
	var allowed: Array = GFX_PACKAGES[sub]
	for cls: String in index:
		var info: Array = index[cls]
		var forbidden := false
		if info[0] == "gfx":
			forbidden = info[1] != sub and not allowed.has(info[1])
		elif info[0] == "sim":
			forbidden = GFX_SIM_FREE_PACKAGES.has(sub)
		if forbidden and _uses(code, cls):
			out.append("%s aus %s/%s" % [cls, info[0], info[1]])
	return out


func test_gfx_subpackages_follow_the_matrix() -> void:
	var index := _class_index()
	for sub: String in GFX_PACKAGES:
		var seen := 0
		for path in _scripts(ROOT.path_join("gfx").path_join(sub)):
			seen += 1
			for violation in _gfx_violations(_code(path), sub, index):
				check(false, "%s (gfx/%s) benutzt %s (erlaubt: %s, Sim-frei: %s)" % [path, sub, violation, GFX_PACKAGES[sub], GFX_SIM_FREE_PACKAGES.has(sub)])
		check(seen > 5, "gfx/%s enthält Skripte (%d)" % [sub, seen])


func test_gfx_matrix_detector_finds_violations() -> void:
	var index := _class_index()
	check(index.has("WorldView") and index["WorldView"] == ["gfx", "world"], "WorldView liegt in gfx/world")
	check(index.has("UiPainter") and index["UiPainter"] == ["gfx", "kit"], "UiPainter liegt in gfx/kit")
	check_equal(_gfx_violations("var v: WorldView", "kit", index).size(), 1, "kit kennt world nicht")
	check_equal(_gfx_violations("var v: SimView", "kit", index).size(), 1, "kit kennt keine Sim-Klasse (SimView)")
	check_equal(_gfx_violations("var u: Unit", "kit", index).size(), 1, "kit kennt keine Sim-Klasse (Unit)")
	check_equal(_gfx_violations("var c := Const.TILE + UiPainter.col", "kit", index).size(), 0, "kit darf data und sich selbst nennen")
	check_equal(_gfx_violations("var p: UiPainter\nvar v: SimView\nvar u: Unit", "world", index).size(), 0, "world darf kit und die Sim lesen")
	check_equal(_gfx_violations("# WorldView im Kommentar", "kit", index).size(), 1, "Detektor selbst liest rohen Text; Kommentare filtert der Aufrufer")
	check_equal(_gfx_violations(_strip_source("# WorldView im Kommentar\nvar s := \"SimView\""), "kit", index).size(), 0, "Kommentare und Zeichenketten zählen nicht")


func test_gfx_subpackage_matrix_is_acyclic_and_complete() -> void:
	for d in DirAccess.get_directories_at(ROOT.path_join("gfx")):
		check(GFX_PACKAGES.has(d), "scripts/gfx/%s hat keine Regel in GFX_PACKAGES" % d)
	check(DirAccess.get_files_at(ROOT.path_join("gfx")).is_empty(), "scripts/gfx hat keine losen Dateien (alles liegt in kit oder world)")
	for sub: String in GFX_PACKAGES:
		check(DirAccess.dir_exists_absolute(ROOT.path_join("gfx").path_join(sub)), "GFX_PACKAGES: gfx/%s existiert nicht" % sub)
		var stack: Array = (GFX_PACKAGES[sub] as Array).duplicate()
		var visited := {}
		while not stack.is_empty():
			var next: String = stack.pop_back()
			check(GFX_PACKAGES.has(next), "GFX_PACKAGES: gfx/%s verweist auf unbekanntes Paket %s" % [sub, next])
			check(next != sub, "Zyklus in GFX_PACKAGES über gfx/%s" % sub)
			if visited.has(next):
				continue
			visited[next] = true
			stack.append_array(GFX_PACKAGES.get(next, []))
	for sub: String in GFX_SIM_FREE_PACKAGES:
		check(GFX_PACKAGES.has(sub), "GFX_SIM_FREE_PACKAGES: gfx/%s ist kein Paket" % sub)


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
				if info[0] != "sim" or info[1] == sub or allowed.has(info[1]):
					continue
				if SIM_HUB_CLASSES.has(cls) and SIM_HUB_USERS.has(sub):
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
	for sub: String in SIM_HUB_USERS:
		check(SIM_PACKAGES.has(sub), "SIM_HUB_USERS: sim/%s ist kein Paket" % sub)
	# Die Blätter dürfen den Hub nie nennen (Positivliste statt Ausnahme für alle).
	for leaf in ["core", "entities", "map", "path"]:
		check(not SIM_HUB_USERS.has(leaf), "%s ist ein Blatt und darf SimWorld nicht kennen" % leaf)


func test_dev_tools_are_not_part_of_the_game() -> void:
	var presets := FileAccess.get_file_as_string("res://export_presets.cfg")
	var names := 0
	var excluded := 0
	for line in presets.split("\n"):
		if line.begins_with("name=\""):
			names += 1
		if line.begins_with("exclude_filter=") and line.contains("scripts/app/dev/*"):
			excluded += 1
	check(names >= 3, "Exportvorlagen gefunden (%d, Web/Linux/Windows)" % names)
	check_equal(excluded, names, "jedes Export-Preset (%d) schließt scripts/app/dev vom Export aus" % names)
	var all: Array[String] = []
	for layer in ["scripts", "tests"]:
		all.append_array(_scripts("res://" + layer))
	var seen := 0
	for path in all:
		if path.begins_with(DEV_DIR):
			continue
		seen += 1
		var code := _code(path)
		for cls: String in DEV_CLASSES:
			check(not _uses(code, cls), "%s benennt das Entwicklungswerkzeug %s direkt (nur dynamisch über den Pfad laden)" % [path, cls])
	check(seen > 200, "Skripte auf Entwicklungswerkzeug geprüft (%d)" % seen)


func test_command_dictionaries_are_built_only_by_the_factory() -> void:
	var seen := 0
	for layer: String in ALLOWED:
		for path in _scripts(ROOT.path_join(layer)):
			seen += 1
			if COMMAND_FORM_FILES.has(path):
				continue
			check(not _code(path).contains("Protocol.Command"), "%s benutzt Protocol.Command; Befehle baut nur `Commands` (data)" % path)
	check(seen > 200, "alle Schichten gescannt (%d)" % seen)


## Der Befehlsweg der UI (`(Dictionary) -> bool`) wird an genau einer Stelle aufgerufen: `ModeContext.issue_command`.
func test_ui_command_path_has_a_single_call_site() -> void:
	var seen := 0
	for path in _scripts(ROOT.path_join("ui")):
		seen += 1
		if path.ends_with("/modes/mode_context.gd"):
			continue
		var code := _code(path)
		check(not code.contains("_issue.call(") and not code.contains("issue.call("), "%s ruft den Befehls-Callable roh auf (issue_command/issue benutzen)" % path)
	check(seen > 50, "ui gescannt (%d)" % seen)
