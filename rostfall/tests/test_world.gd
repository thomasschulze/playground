extends TestCase
## Erreichbarkeit und Grundeigenschaften der generierten Level für viele Seeds (Phase-3-Abnahme: 20 Zufallsseeds).

const LEVEL_IDS := ["lager", "ruinen:0", "ruinen:1", "ruinen:2", "fabrik:0", "fabrik:1", "fabrik:2", "kern:0", "kern:1"]

## Altfehler der JS-Generatoren, die der 1:1-Port bewusst mitbringt (Parität!). Mit `node` gegengeprüft: die JS-Version erzeugt für
## dieselben Seeds dieselben Level. Behebung gehört NACH die Paritätsabnahme (dann Golden neu erzeugen):
##  - "spawn": Der Spawn-Punkt (Treppe ± 1) liegt auf einem nicht begehbaren Feld.
##  - "gate": Das Nordtor des Lagers (26,0) ist vom Spawn aus nicht erreichbar (Außenmauer-Rauschen verschließt es).
const KNOWN_JS_DEFECTS := {
	"2081490 ruinen:0": "spawn", "1789812 ruinen:0": "spawn", "8008708 ruinen:2": "spawn",
	"16089513 lager": "gate", "15893898 lager": "gate",
}


func test_stairs_reachable_from_spawn() -> void:
	var seeder := Rng.new(20240607)
	var total_ms := 0
	var levels := 0
	for n in 20:
		var seed_value := seeder.int_in(1, 16777215)
		var rng := Rng.new(seed_value)
		for id in LEVEL_IDS:
			var t0 := Time.get_ticks_msec()
			var L := LevelGenerator.generate(id, seed_value, rng, {})
			total_ms += Time.get_ticks_msec() - t0
			levels += 1
			var label := "Seed %d %s" % [seed_value, id]
			var defect: String = KNOWN_JS_DEFECTS.get("%d %s" % [seed_value, id], "")
			var spawn_ok := L.is_walkable(L.spawn.x, L.spawn.y)
			check_equal(spawn_ok, defect != "spawn", "%s: Spawn begehbar (bekannter JS-Defekt: %s)" % [label, defect])
			var dist := GridOps.bfs(L, L.spawn.x, L.spawn.y, func(x: int, y: int) -> bool: return L.is_walkable(x, y))
			for key in L.stairs:
				var parts: PackedStringArray = key.split(",")
				var sx := int(parts[0])
				var sy := int(parts[1])
				# Die Treppe selbst ist begehbar; erreichbar heißt: ein Nachbarfeld oder das Feld ist im BFS-Bereich.
				var reachable := dist[sy * L.w + sx] >= 0
				for d in Const.DIRS8:
					if L.in_bounds(sx + d.x, sy + d.y) and dist[(sy + d.y) * L.w + sx + d.x] >= 0:
						reachable = true
				if defect == "gate" and key == "26,0":
					check(not reachable, "%s: Nordtor ist wie in JS unerreichbar" % label)
				else:
					check(reachable or defect == "spawn", "%s: Treppe %s erreichbar" % [label, key])
			if id != "lager":
				var has_up := false
				var has_down := false
				for key in L.stairs:
					var to: String = L.stairs[key]["to"]
					if L.tile_at(int(key.split(",")[0]), int(key.split(",")[1])) == 12:
						has_up = true
					else:
						has_down = true
				check(has_up, "%s: Treppe aufwärts" % label)
				check(has_down or id == "ruinen:2" or id == "fabrik:2" or id == "kern:1", "%s: Treppe abwärts" % label)
			var enemies := 0
			var bosses := 0
			for a in L.actors:
				if a.kind == "enemy":
					enemies += 1
					check(L.is_walkable(a.x, a.y), "%s: Gegner steht begehbar" % label)
				if a.boss:
					bosses += 1
			if id in ["ruinen:2", "fabrik:2", "kern:1"]:
				check_equal(bosses, 1, "%s: genau ein Boss" % label)
			else:
				check_equal(bosses, 0, "%s: kein Boss" % label)
				if id != "lager":
					check(enemies > 5, "%s: Gegner vorhanden" % label)
	print("  Level-Erzeugung: %d Level in %d ms (%.0f ms je Level)" % [levels, total_ms, float(total_ms) / float(levels)])


func test_lager_content() -> void:
	var L := LevelGenerator.generate("lager", 777, Rng.new(1), {})
	check_equal(L.w, 54, "Lager Breite")
	check_equal(L.h, 38, "Lager Höhe")
	var npcs := 0
	for a in L.actors:
		if a.kind == "npc":
			npcs += 1
	check_equal(npcs, 6, "6 NPCs")
	check(bool(L.meta.get("safe", false)), "Lager ist sicher")
	check_equal(L.stairs.size(), 3, "3 Tore")
	check_equal(L.stairs["0,18"].get("requires"), "kernschluessel", "Westtor braucht Schlüssel")
