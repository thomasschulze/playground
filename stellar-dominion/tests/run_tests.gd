extends SceneTree
## Headless test runner: godot --headless --path . -s tests/run_tests.gd
## Discovers every tests/test_*.gd (a TestCase subclass) and runs all its test_* methods.
## Exits with code 1 when any check fails. `-- --only=<teil des dateinamens>` führt nur passende Dateien aus.

const TEST_DIR := "res://tests"


func _initialize() -> void:
	var failures: Array[String] = []
	var count := 0
	var only := ""
	for arg in OS.get_cmdline_user_args():
		if arg.begins_with("--only="):
			only = arg.substr(7)
	for file in _test_files():
		if only != "" and not file.contains(only):
			continue
		var script: GDScript = load(TEST_DIR.path_join(file))
		if script == null or not script.can_instantiate():
			failures.append("%s: Skript lässt sich nicht laden" % file.get_basename())
			continue
		var case: TestCase = script.new()
		case.tree = self
		for method in case.get_method_list():
			var method_name: String = method["name"]
			if not method_name.begins_with("test_"):
				continue
			case.current_test = "%s.%s" % [file.get_basename(), method_name]
			case.call(method_name)
			count += 1
		failures.append_array(case.failures)
	for failure in failures:
		printerr("✘ ", failure)
	if count == 0:
		# Ein leerer Lauf (falsches --only, kaputter Suchpfad) darf nie als „grün“ durchgehen.
		printerr("✘ Keine Tests gefunden%s – Exitcode 1." % ((" (--only=%s)" % only) if only != "" else ""))
		quit(1)
		return
	if failures.is_empty():
		print("✔ %d Tests bestanden." % count)
	else:
		printerr("%d von %d Tests mit Fehlern (%d Prüfungen)." % [_failed_tests(failures), count, failures.size()])
	quit(0 if failures.is_empty() else 1)


func _test_files() -> PackedStringArray:
	var files := PackedStringArray()
	for file in DirAccess.get_files_at(TEST_DIR):
		if file.begins_with("test_") and file.ends_with(".gd"):
			files.append(file)
	files.sort()
	return files


func _failed_tests(failures: Array[String]) -> int:
	var names := {}
	for failure in failures:
		names[failure.get_slice(":", 0)] = true
	return names.size()
