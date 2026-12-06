class_name DeepCompare
extends RefCounted
## Vergleicht verschachtelte Daten (Dictionary/Array/Zahlen/Strings) mit Toleranz für Zahlen (int und float sind austauschbar).
## Liefert "" bei Gleichheit, sonst den Pfad und die ersten Abweichungen.


static func diff(expected: Variant, actual: Variant, path := "$", eps := 1e-9) -> String:
	if expected == null or actual == null:
		return "" if (expected == null and actual == null) else "%s: erwartet %s, erhalten %s" % [path, _s(expected), _s(actual)]
	var e_num: bool = expected is int or expected is float
	var a_num: bool = actual is int or actual is float
	if e_num or a_num:
		if e_num and a_num and absf(float(expected) - float(actual)) <= eps:
			return ""
		return "%s: erwartet %s, erhalten %s" % [path, _s(expected), _s(actual)]
	if expected is Dictionary and actual is Dictionary:
		for k in expected:
			if not actual.has(k):
				return "%s.%s fehlt (erwartet %s)" % [path, k, _s(expected[k])]
			var d := diff(expected[k], actual[k], "%s.%s" % [path, k], eps)
			if d != "":
				return d
		for k in actual:
			if not expected.has(k):
				return "%s.%s unerwartet (%s)" % [path, k, _s(actual[k])]
		return ""
	if expected is Array and actual is Array:
		if expected.size() != actual.size():
			return "%s: Länge erwartet %d, erhalten %d" % [path, expected.size(), actual.size()]
		for i in expected.size():
			var d := diff(expected[i], actual[i], "%s[%d]" % [path, i], eps)
			if d != "":
				return d
		return ""
	if typeof(expected) == typeof(actual) and expected == actual:
		return ""
	return "%s: erwartet %s, erhalten %s" % [path, _s(expected), _s(actual)]


static func _s(v: Variant) -> String:
	var t := var_to_str(v)
	return t if t.length() <= 120 else t.substr(0, 120) + "…"
