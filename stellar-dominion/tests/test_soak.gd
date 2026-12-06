extends TestCase
## KI gegen KI über 15 Spielminuten pro Mission (nur mit `-- --long`, dauert einige Minuten).
## Referenz: Ergebnisse der JS-Sim (stellar-dominion-js/test/soak.test.js, normal): Status, Endtick, Einheiten, Gebäude.

const SOAK_TICKS := 15 * 60 * 60
const EXPECTED := {
	1: ["running", 54000, 37, 10],
	2: ["running", 54000, 35, 34],
	3: ["won", 41603, 32, 30],
	4: ["running", 54000, 6, 31],
	5: ["lost", 40549, 12, 16],
	6: ["running", 54000, 54, 35],
	7: ["won", 43215, 28, 55],
	8: ["lost", 48423, 19, 21],
}


func test_ai_vs_ai_soak() -> void:
	if not OS.get_cmdline_user_args().has("--long"):
		return
	for n in range(1, 9):
		var sim := Sim.create_world(MissionDefs.mission_by_id(n), { Sim.OPT_DIFFICULTY: "normal", Sim.OPT_AI_FOR_HUMAN: true })
		var t0 := Time.get_ticks_usec()
		for i in SOAK_TICKS:
			sim.step()
			for e in sim.drain_events():
				check(Protocol.EVENT_TYPES.has(e["type"]), "M%d: unbekanntes Ereignis %s" % [n, e["type"]])
			if sim.mission.status != Protocol.MissionStatus.RUNNING:
				break
		var avg_ms := float(Time.get_ticks_usec() - t0) / 1000.0 / float(maxi(sim.tick, 1))
		_check_invariants(sim, n)
		var got := [String(sim.mission.status), sim.tick, sim.units.size(), sim.buildings.size()]
		check_equal(got, EXPECTED[n], "M%d Soak-Ergebnis" % n)
		check(avg_ms < 3.0, "M%d: %.3f ms/Tick" % [n, avg_ms])
		print("# M%d %s Tick %d, %d Einheiten, %d Gebäude, %.3f ms/Tick" % [n, got[0], sim.tick, got[2], got[3], avg_ms])


func _check_invariants(sim: SimView, n: int) -> void:
	for u in sim.units:
		check(is_finite(u.x) and is_finite(u.y), "M%d: endliche Positionen" % n)
		check(u.hp > 0.0 and u.hp <= u.max_hp + 1e-6, "M%d: hp im Bereich" % n)
		if u.occupies_grid and u.tile >= 0:
			check_equal(sim.map.unit_at[u.tile], u.id, "M%d: Raster-Reservierung" % n)
	for p in sim.players:
		check(is_finite(p.credits) and p.credits >= -1e-6, "M%d: Credits gültig" % n)
