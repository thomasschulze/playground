extends TestCase
## `StableSort.by_key`: sortiert nach Schlüssel, gleiche Schlüssel behalten ihre Einfügereihenfolge.


func test_ascending_keeps_insertion_order_on_ties() -> void:
	var items: Array = [["a", 2.0], ["b", 1.0], ["c", 2.0], ["d", 1.0], ["e", 0.5]]
	var sorted := StableSort.by_key(items, func(it: Array) -> float: return it[1])
	var names: Array = []
	for it: Array in sorted:
		names.append(it[0])
	check_equal(names, ["e", "b", "d", "a", "c"], "aufsteigend, Gleichstand nach Einfügereihenfolge")


func test_descending_keeps_insertion_order_on_ties() -> void:
	var items: Array = [["a", 2.0], ["b", 1.0], ["c", 2.0], ["d", 1.0], ["e", 3.0]]
	var sorted := StableSort.by_key(items, func(it: Array) -> float: return it[1], true)
	var names: Array = []
	for it: Array in sorted:
		names.append(it[0])
	check_equal(names, ["e", "a", "c", "b", "d"], "absteigend, Gleichstand nach Einfügereihenfolge")


func test_input_is_untouched_and_all_equal_is_identity() -> void:
	var items: Array = [3, 1, 2]
	var sorted := StableSort.by_key(items, func(n: int) -> int: return n)
	check_equal(items, [3, 1, 2], "Eingabe unverändert")
	check_equal(sorted, [1, 2, 3], "sortierte Kopie")
	var same: Array = ["x", "y", "z", "w"]
	check_equal(StableSort.by_key(same, func(_s: String) -> int: return 7), same, "alle gleich: Reihenfolge bleibt")
	check_equal(StableSort.by_key(same, func(_s: String) -> int: return 7, true), same, "alle gleich absteigend")
	check_equal(StableSort.by_key([], func(n: int) -> int: return n), [], "leer")


func test_many_ties_stay_stable() -> void:
	var items: Array = []
	for i in 200:
		items.append([i % 3, i])
	var sorted := StableSort.by_key(items, func(it: Array) -> int: return it[0])
	var last_key := -1
	var last_index := -1
	for it: Array in sorted:
		if it[0] == last_key:
			check(it[1] > last_index, "Reihenfolge innerhalb des Schlüssels %d" % last_key)
		last_key = it[0]
		last_index = it[1]
	check_equal(sorted.size(), 200, "nichts verloren")
