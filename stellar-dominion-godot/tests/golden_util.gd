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



## Kanonischer Zustandsstring wie `stateString` in tools/golden/make_traces.mjs.
static func state_string(w: SimView) -> String:
	var us: Array[Unit] = []
	us.assign(w.units)
	us.sort_custom(func(a: Unit, b: Unit) -> bool: return a.id < b.id)
	var parts_u := PackedStringArray()
	for u in us:
		parts_u.append("u%d,%s,%d,%d,%d,%d" % [u.id, u.type, u.owner, fx(u.x), fx(u.y), fx(u.hp)])
	var bs: Array[Building] = []
	bs.assign(w.buildings)
	bs.sort_custom(func(a: Building, b: Building) -> bool: return a.id < b.id)
	var parts_b := PackedStringArray()
	for b in bs:
		parts_b.append("b%d,%s,%d,%d" % [b.id, b.type, b.owner, fx(b.hp)])
	var cr := PackedStringArray()
	for p in w.players:
		cr.append(str(fx(p.credits)))
	return "%d|%s|%s|%s" % [w.tick, ";".join(parts_u), ";".join(parts_b), ",".join(cr)]


## Läuft eine Mission wie make_traces.mjs und liefert `{samples:[{tick,hash,units,buildings}], events, end}`.
static func run_trace(mission_def: Dictionary, ticks: int, stop_after_samples: int = -1) -> Dictionary:
	var w := Sim.create_world(mission_def, { Sim.OPT_DIFFICULTY: "normal", Sim.OPT_AI_FOR_HUMAN: true })
	var samples: Array = []
	var events := {}
	var end: Variant = null
	for i in range(1, ticks + 1):
		w.step()
		for e in w.drain_events():
			var t := String(e["type"])
			events[t] = int(events.get(t, 0)) + 1
		if i % 60 == 0:
			samples.append({ "tick": w.tick, "hash": hex(fnv_str(state_string(w))), "units": w.units.size(), "buildings": w.buildings.size() })
			if stop_after_samples > 0 and samples.size() >= stop_after_samples:
				break
		if w.mission.status != Protocol.MissionStatus.RUNNING:
			end = { "tick": w.tick, "status": String(w.mission.status) }
			break
	return { "samples": samples, "events": events, "end": end }
