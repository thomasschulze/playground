extends TestCase
## Golden-Traces: Die GDScript-Sim muss pro Mission über 3 Spielminuten (180 Samples) Bit für Bit
## dieselben Zustands-Hashes, Ereigniszähler und dasselbe Ende liefern wie die JS-Sim.


func _golden(n: int) -> Dictionary:
	return JSON.parse_string(FileAccess.get_file_as_string("res://tests/golden/mission_%d.json" % n))


func test_traces_match_js() -> void:
	for n in range(1, 9):
		var g := _golden(n)
		var want: Array = g["samples"]
		var got := GoldenUtil.run_trace(MissionDefs.mission_by_id(n), int(g["ticks"]))
		var samples: Array = got["samples"]
		check_equal(samples.size(), want.size(), "M%d Sample-Anzahl" % n)
		for i in mini(samples.size(), want.size()):
			if samples[i]["hash"] != want[i]["hash"]:
				check(false, "M%d: erster Unterschied bei Sample %d (Tick %d)" % [n, i, (i + 1) * 60])
				break
		var events: Dictionary = got["events"]
		var want_events: Dictionary = g["events"]
		for key: String in want_events:
			check_equal(events.get(key, 0), int(want_events[key]), "M%d Ereignisse %s" % [n, key])
		check_equal(events.size(), want_events.size(), "M%d Ereignisarten" % n)
		check_equal(got["end"], g["end"], "M%d Missionsende" % n)
