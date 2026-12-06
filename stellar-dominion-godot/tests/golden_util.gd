class_name GoldenUtil
extends RefCounted
## Hash-Helfer für die Golden-Tests (müssen exakt zu tools/golden/make_traces.mjs passen).


static func fnv1a(bytes: PackedByteArray) -> int:
	var h := 0x811c9dc5
	for b in bytes:
		h ^= b
		h = (h * 0x01000193) & 0xFFFFFFFF
	return h


static func fnv_str(s: String) -> int:
	return fnv1a(s.to_utf8_buffer())


static func hex(h: int) -> String:
	return "%08x" % h


## Zahl → ganze Zahl in 1e-4-Einheiten (JS-Math.round).
static func fx(v: float) -> int:
	return Bits.js_round_i(v * 10000.0)


static func map_hashes(map: GameMap) -> Dictionary:
	var res16 := PackedByteArray()
	res16.resize(map.resource.size() * 2)
	for i in map.resource.size():
		var v := map.resource[i]
		res16[2 * i] = v & 255
		res16[2 * i + 1] = v >> 8
	var springs := ""
	for s in map.springs:
		springs += "%d,%d;" % [s.x, s.y]
	var decor := ""
	for d in map.decor:
		decor += "%s,%d,%d,%d;" % [d["kind"], fx(d["x"]), fx(d["y"]), d["variant"]]
	var zones := ""
	for z in map.zones:
		zones += "%d,%d,%d;" % [fx(z["x"]), fx(z["y"]), fx(z["radius"])]
	return {
		"terrain": hex(fnv1a(map.terrain)),
		"resource": hex(fnv1a(res16)),
		"springs": hex(fnv_str(springs)),
		"decor": hex(fnv_str(decor)),
		"zones": hex(fnv_str(zones)),
	}

