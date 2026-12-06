class_name Golden
extends RefCounted
## Lädt die Golden-Dumps aus der JS-Version (tests/golden/*.json.gz). Godots JSON liefert alle Zahlen als float –
## für Ganzzahlen `Golden.i(x)` bzw. `Golden.ints(arr)` benutzen.

const DIR := "res://tests/golden/"
static var _cache := {}


static func load_json(name: String) -> Variant:
	if _cache.has(name):
		return _cache[name]
	var f := FileAccess.open(DIR + name + ".json.gz", FileAccess.READ)
	assert(f != null, "Golden-Datei fehlt: " + name)
	var raw := f.get_buffer(f.get_length())
	var text := raw.decompress_dynamic(-1, FileAccess.COMPRESSION_GZIP).get_string_from_utf8()
	var data: Variant = JSON.parse_string(text)
	_cache[name] = data
	return data


static func load_text(name: String) -> String:
	var f := FileAccess.open(DIR + name, FileAccess.READ)
	assert(f != null, "Golden-Datei fehlt: " + name)
	return f.get_as_text().strip_edges()


static func i(x: Variant) -> int:
	return int(x)


static func ints(arr: Array) -> Array[int]:
	var out: Array[int] = []
	for x in arr:
		out.append(int(x))
	return out
