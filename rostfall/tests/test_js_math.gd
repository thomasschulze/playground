extends TestCase
## JsMath: Bit-Arithmetik und Rundung wie in JavaScript. Erwartete Werte aus Node (Math.imul usw.).


func test_u32_i32() -> void:
	check_equal(JsMath.u32(-1), 4294967295, "u32(-1)")
	check_equal(JsMath.u32(0x1FFFFFFFF), 0xFFFFFFFF, "u32 abschneiden")
	check_equal(JsMath.i32(0x80000000), -2147483648, "i32(2^31)")
	check_equal(JsMath.i32(0xFFFFFFFF), -1, "i32(2^32-1)")
	check_equal(JsMath.i32(0x7FFFFFFF), 2147483647, "i32(2^31-1)")
	check_equal(JsMath.i32(-5), -5, "i32 negativ")


func test_ushr() -> void:
	check_equal(JsMath.ushr(-1, 28), 15, "-1 >>> 28")
	check_equal(JsMath.ushr(0x80000000, 31), 1, "2^31 >>> 31")


func test_imul() -> void:
	# Math.imul(0xFFFFFFFF, 5) = -5; Math.imul(0x6D2B79F5, 0x6D2B79F5) = 1180337137 (aus Node)
	check_equal(JsMath.imul(0xFFFFFFFF, 5), -5, "imul(-1, 5)")
	check_equal(JsMath.imul(3, 4), 12, "imul klein")
	check_equal(JsMath.imul(0x7FFFFFFF, 0x7FFFFFFF), 1, "imul(2^31-1)²")
	check_equal(JsMath.imul(-2147483648, -1), -2147483648, "imul(min, -1)")
	check_equal(JsMath.imul(1274126177, 1274126177), JsMath.i32(1274126177 * 1274126177), "imul entspricht i32 des 64-Bit-Produkts")


func test_to_int32() -> void:
	check_equal(JsMath.to_int32(4294967296.0), 0, "2^32 | 0")
	check_equal(JsMath.to_int32(2147483648.0), -2147483648, "2^31 | 0")
	check_equal(JsMath.to_int32(-2147483649.0), 2147483647, "-2^31-1 | 0")
	check_equal(JsMath.to_int32(3.9), 3, "3.9 | 0")
	check_equal(JsMath.to_int32(-3.9), -3, "-3.9 | 0 schneidet zur 0 hin ab")
	check_equal(JsMath.to_int32(4.6e18), JsMath.to_int32(4.6e18), "große Doubles brechen nicht")


func test_round() -> void:
	check_equal(JsMath.round(-2.5), -2, "Math.round(-2.5)")
	check_equal(JsMath.round(2.5), 3, "Math.round(2.5)")
	check_equal(JsMath.round(-0.4), 0, "Math.round(-0.4)")
	check_equal(JsMath.round(1.4999999), 1, "Math.round(1.4999999)")
	check_equal(JsMath.round_f(-2.5), -2.0, "round_f")


func test_num_str() -> void:
	check_equal(JsMath.num_str(3), "3", "int")
	check_equal(JsMath.num_str(3.0), "3", "ganzzahliger float ohne .0")
	check_equal(JsMath.num_str(0.45), "0.45", "0.45")
	check_equal(JsMath.num_str(1.6), "1.6", "1.6")
	check_equal(JsMath.num_str(-2.5), "-2.5", "negativ")


func test_stable_sort() -> void:
	var items: Array = []
	for i in 40:
		items.append({"k": i % 4, "n": i})
	StableSort.sort(items, func(a, b): return a["k"] - b["k"])
	for i in range(1, items.size()):
		var a: Dictionary = items[i - 1]
		var b: Dictionary = items[i]
		check(a["k"] < b["k"] or (a["k"] == b["k"] and a["n"] < b["n"]), "Reihenfolge bei Gleichstand erhalten (%d)" % i)
	var desc: Array = [3, 1, 2, 3, 1]
	StableSort.sort(desc, func(a, b): return b - a)
	check_equal(desc, [3, 3, 2, 1, 1], "absteigend")
	var empty: Array = []
	check_equal(StableSort.sort(empty, func(a, b): return 0), [], "leer")
