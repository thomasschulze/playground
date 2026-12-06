extends TestCase
## Rng, hash2, vnoise, fbm gegen Golden-Werte aus src/core/rng.js und noise.js (Floats ±1e-12, bei RNG exakt gleich).


func test_rng_next_exact() -> void:
	var data: Dictionary = Golden.load_json("rng")["seeds"]
	for key in data:
		var d: Dictionary = data[key]
		var rng := Rng.new(int(key))
		check_equal(rng.s, Golden.i(d["state0"]), "Startzustand Seed %s" % key)
		var bad := 0
		for i in 1000:
			var v := rng.next()
			# Godots JSON-Parser rundet Dezimalzahlen nicht exakt: über den 32-Bit-Zähler (v * 2^32) exakt vergleichen.
			if roundi(v * 4294967296.0) != roundi(float(d["next"][i]) * 4294967296.0) or absf(v - float(d["next"][i])) > 1e-12:
				bad += 1
				if bad <= 3:
					check(false, "Seed %s next()[%d]: erwartet %s, erhalten %s" % [key, i, d["next"][i], v])
		check_equal(rng.s, Golden.i(d["stateAfter"]), "Zustand nach 1000 Werten, Seed %s" % key)


func test_rng_helpers() -> void:
	var data: Dictionary = Golden.load_json("rng")["seeds"]
	for key in data:
		var d: Dictionary = data[key]
		var seed_value := int(key)
		var r := Rng.new(seed_value)
		for i in 200:
			check_equal(r.int_in(-5, 20), Golden.i(d["int"][i]), "int_in Seed %s #%d" % [key, i])
		r = Rng.new(seed_value)
		for i in 100:
			check_close(r.float_in(2.0, 9.0), float(d["float"][i]), 1e-12, "float_in Seed %s #%d" % [key, i])
		r = Rng.new(seed_value)
		for i in 100:
			check_equal(1 if r.chance(0.3) else 0, Golden.i(d["chance"][i]), "chance Seed %s #%d" % [key, i])
		r = Rng.new(seed_value)
		for i in 100:
			check_equal(r.pick(["a", "b", "c", "d", "e", "f", "g"]), d["pick"][i], "pick Seed %s #%d" % [key, i])
		r = Rng.new(seed_value)
		for i in 100:
			check_equal(r.weighted([["a", 1], ["b", 3], ["c", 0.5], ["d", 0]]), d["weighted"][i], "weighted Seed %s #%d" % [key, i])
		r = Rng.new(seed_value)
		for i in 25:
			var arr: Array = range(10 if i < 20 else 31)
			r.shuffle(arr)
			check_equal(arr, Golden.ints(d["shuffle"][i]), "shuffle Seed %s #%d" % [key, i])
		check_equal(r.s, Golden.i(d["shuffleState"]), "Zustand nach Shuffles Seed %s" % key)


func test_seed_zero_becomes_one() -> void:
	check_equal(Rng.new(0).s, 1, "Seed 0 → 1")
	check_equal(Rng.new(4294967296 + 5).s, 5, "Seed mod 2^32")


func test_hash2() -> void:
	for e in Golden.load_json("noise")["hash2"]:
		var got := Rng.hash2(float(e[0]), float(e[1]), float(e[2]))
		check_close(got, float(e[3]), 1e-12, "hash2(%s,%s,%s)" % [e[0], e[1], e[2]])


func test_vnoise_fbm() -> void:
	var data: Dictionary = Golden.load_json("noise")
	for e in data["vnoise"]:
		check_close(ValueNoise.vnoise(float(e[0]), float(e[1]), float(e[2]), float(e[3])), float(e[4]), 1e-12, "vnoise(%s,%s,%s,%s)" % [e[0], e[1], e[2], e[3]])
	for e in data["fbm"]:
		check_close(ValueNoise.fbm(float(e[0]), float(e[1]), float(e[2]), float(e[3])), float(e[4]), 1e-12, "fbm(%s,%s,%s,%s)" % [e[0], e[1], e[2], e[3]])
