extends TestCase
## Missionscodes müssen wertgleich zum JS-Original sein (per `node -e` aus app/missionCodes.js berechnet).

const JS_CODES := {
	0: "EN7C9D", 1: "AY6TGJ", 2: "L4Y2MP", 3: "886EDU", 4: "4HYRRZ", 5: "ZNGEY6", 6: "LYD38B", 7: "BFDNBG",
	8: "YKCEBM", 9: "6B8SPS", 10: "8TBU8X", 11: "5P9DA4", 12: "ZQFFA9",
}


func test_codes_match_js() -> void:
	for id: int in JS_CODES:
		check_equal(MissionCodes.code_for_mission(id), JS_CODES[id], "Code Mission %d" % id)


func test_redeem_lookup() -> void:
	var ids := [1, 2, 3, 4, 5, 6, 7, 8]
	check_equal(MissionCodes.mission_for_code(" 886edu ", ids), 3, "Klein-/Großschreibung und Leerzeichen")
	check_equal(MissionCodes.mission_for_code("XXXXXX", ids), -1, "ungültiger Code")
	check_equal(MissionCodes.mission_for_code("", ids), -1, "leerer Code")
	check_equal(MissionCodes.mission_for_code("EN7C9D", ids), -1, "Code einer fremden Mission")


func test_codes_are_unique_and_valid() -> void:
	var seen := {}
	for id in range(1, 9):
		var code := MissionCodes.code_for_mission(id)
		check_equal(code.length(), 6, "Länge")
		for ch in code:
			check(MissionCodes.ALPHABET.contains(ch), "Zeichen im Alphabet: %s" % ch)
		check(not seen.has(code), "eindeutig")
		seen[code] = true
