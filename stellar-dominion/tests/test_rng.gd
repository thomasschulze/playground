extends TestCase
## RNG und Noise müssen die JS-Werte exakt liefern (Referenz: stellar-dominion-js/src/sim/core).


func test_mulberry32_matches_js() -> void:
	var r := Rng.new(1234)
	var want := [0.07329497812315822, 0.7034119898453355, 0.9028560190927237, 0.9705493662040681, 0.04096397617831826]
	for v: float in want:
		# Der GDScript-Literal-Parser ist nicht immer auf 1 ulp genau, daher Toleranz statt Gleichheit.
		check(absf(r.next() - v) < 1e-15, "mulberry32 Seed 1234")
	var q := Rng.new(7)
	for v: int in [3, 3, 6]:
		check_equal(q.int_range(3, 6), v, "int_range Seed 7")


func test_rng_ranges() -> void:
	var r := Rng.new(7)
	for i in 2000:
		var f := r.next()
		check(f >= 0.0 and f < 1.0, "next() in [0,1)")
		var n := r.int_range(3, 6)
		check(n >= 3 and n <= 6, "int_range in [3,6]")
	check_equal(r.weighted([["a", 0], ["b", 1]]), "b", "weighted ignoriert Gewicht 0")
	check_equal(r.weighted([]), null, "weighted leer")


func test_noise_matches_js_and_is_bounded() -> void:
	var n := ValueNoise.new(9)
	check(absf(n.fbm(0.37, 0.11) - 0.33765938544079305) < 1e-14, "fbm(0.37,0.11)")
	check(absf(n.fbm(5.55, 1.65) - 0.6969287193595115) < 1e-14, "fbm(5.55,1.65)")
	for i in 200:
		var v := n.fbm(i * 0.37, i * 0.11)
		check(v >= 0.0 and v < 1.0, "fbm in [0,1)")
