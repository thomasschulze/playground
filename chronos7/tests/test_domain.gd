extends TestCase
## Unit tests for the pure domain: Inventory, GameState, TimeMachine.


func _machine() -> TimeMachine:
	return TimeMachine.new(ChronosDestinations.all(), "lab", 3)


func test_inventory_is_an_ordered_set() -> void:
	var inventory := Inventory.new()
	inventory.add("a")
	inventory.add("b")
	inventory.add("a")
	check_equal(inventory.list(), ["a", "b"] as Array[String], "keine Duplikate")
	inventory.remove("x")
	inventory.remove("a")
	check_equal(inventory.list(), ["b"] as Array[String], "entfernen")


func test_game_state_flags_are_strict_booleans() -> void:
	var state := GameState.new("lab", 0)
	check(state.flag("x") == false, "unbekanntes Flag ist false")
	state.set_flag("x")
	check(state.flag("x") == true, "gesetztes Flag ist true")
	state.set_flag("x", false)
	check(not state.flag("x"), "Flag zurückgesetzt")
	check_equal(state.value("code", [0]), [0], "Fallback für Werte")


func test_game_state_round_trips_through_a_dict() -> void:
	var state := GameState.new("lab", 1000)
	state.set_flag("f")
	state.set_value("code", [2, 2, 1, 9])
	state.add_item("zange")
	state.record_click()
	state.move_to("burg.hof")
	var copy := GameState.from_dict(state.to_dict(5000), 9000)
	check(copy.flag("f"), "Flag übernommen")
	check_equal(copy.value("code"), [2, 2, 1, 9], "Wert übernommen")
	check(copy.has_item("zange"), "Inventar übernommen")
	check_equal(copy.scene_id, "burg.hof", "Szene übernommen")
	check_equal(copy.summary(9000)["seconds"], 4, "Spielzeit läuft weiter")


func test_machine_needs_destination_and_charge() -> void:
	var machine := _machine()
	check_equal(machine.engage().reason, MachineResult.Refusal.NO_DESTINATION, "ohne Ziel")
	check(machine.select("burg").ok, "Burg wählbar")
	check_equal(machine.engage().reason, MachineResult.Refusal.NO_CHARGE, "ohne Ladung")
	machine.add_charge()
	var jump := machine.engage()
	check(jump.ok, "Sprung gelingt")
	check_equal(jump.origin.id, "lab", "Abflugort")
	check_equal(jump.destination.id, "burg", "Ziel")
	check_equal(machine.charge, 0, "Ladung verbraucht")


func test_machine_locks_visited_current_and_home() -> void:
	var machine := _machine()
	check_equal(machine.availability("lab").reason, MachineResult.Refusal.UNKNOWN_DESTINATION, "Labor steht nicht auf dem Wahlrad")
	check_equal(machine.availability("home").reason, MachineResult.Refusal.NEEDS_FULL_CORE, "Heimkehr gesperrt")
	machine.add_charge()
	machine.select("urwald")
	machine.engage()
	check_equal(machine.availability("urwald").reason, MachineResult.Refusal.ALREADY_HERE, "aktueller Ort")
	machine.add_charge()
	machine.select("burg")
	machine.engage()
	check_equal(machine.availability("urwald").reason, MachineResult.Refusal.VISITED, "besuchter Ort")


func test_resonators_fill_the_core_and_add_charge() -> void:
	var machine := _machine()
	check(machine.insert_resonator("bernstein").ok, "erster Resonator")
	check_equal(machine.insert_resonator("bernstein").reason, MachineResult.Refusal.ALREADY_INSERTED, "doppelt")
	machine.insert_resonator("blitzflasche")
	var last := machine.insert_resonator("plasmazelle")
	check_equal(last.filled, 3, "drei Kammern")
	check(machine.is_core_full, "Kern voll")
	check_equal(machine.charge, 3, "drei Ladungen")
	check_equal(machine.insert_resonator("x").reason, MachineResult.Refusal.CORE_FULL, "kein Platz mehr")
	check(machine.availability("home").ok, "Heimkehr frei")


func test_machine_state_round_trips() -> void:
	var machine := _machine()
	machine.add_charge()
	machine.select("station")
	machine.engage()
	machine.insert_resonator("plasmazelle")
	var copy := _machine()
	copy.restore(machine.to_dict())
	check_equal(copy.location.id, "station", "Ort")
	check(copy.is_visited("lab"), "besucht")
	check_equal(copy.slots, ["plasmazelle"] as Array[String], "Kammern")
	check_equal(copy.charge, 1, "Ladung")
