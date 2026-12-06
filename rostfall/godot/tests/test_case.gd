class_name TestCase
extends RefCounted
## Minimal xUnit-style base: subclasses define `func test_*()` methods and use the assertions below.
## Failures are collected, not thrown, so one run reports every broken check.

var failures: Array[String] = []
var current_test := ""
## Set by the runner for tests that need a SceneTree (loading scenes).
var tree: SceneTree


func check(condition: bool, message: String) -> bool:
	if not condition:
		failures.append("%s: %s" % [current_test, message])
	return condition


func check_equal(actual: Variant, expected: Variant, message := "") -> bool:
	return check(actual == expected, "%s – erwartet %s, erhalten %s" % [message, var_to_str(expected), var_to_str(actual)])


func check_contains(text: String, fragment: String, message := "") -> bool:
	return check(text.contains(fragment), "%s – „%s“ nicht in „%s“" % [message, fragment, text])


func check_close(actual: float, expected: float, tolerance := 1e-12, message := "") -> bool:
	return check(absf(actual - expected) <= tolerance, "%s – erwartet %s, erhalten %s" % [message, expected, actual])
