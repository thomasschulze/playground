extends TestCase
## Speichern/Laden: Round-Trip mitten im Spiel, Weiterspielen nach dem Laden, Import der JS-Export-Codes.

const SNAP_KEYS := ["t", "L", "rng", "p", "cd", "st", "inv", "eq", "en", "gi", "ks", "q"]


func _play(pt: Playthrough, cmds: Array, from: int, to: int) -> void:
	for i in range(from, to):
		pt.apply(cmds[i])


func _same(a: Dictionary, b: Dictionary, label: String) -> void:
	for k in SNAP_KEYS:
		var d := DeepCompare.diff(a[k], b[k], "%s.%s" % [label, k], 1e-9)
		check(d == "", d)


func test_roundtrip_and_continue() -> void:
	var data: Dictionary = Golden.load_json("playthrough_spaeher")
	var cmds: Array = data["commands"]
	var a := Playthrough.new()
	_play(a, cmds, 0, 500)
	var code := SaveCodec.encode(SaveCodec.serialize(a.game))
	check(code.length() > 1000, "Code nicht leer")
	var d: Variant = SaveCodec.decode(code)
	check(d is Dictionary, "Code lässt sich entschlüsseln")
	var g2 := Game.new()
	check_equal(SaveCodec.load_into(g2, d), "", "Laden meldet keinen Fehler")
	var b := Playthrough.new(g2)
	a.snapshot()
	_same(a.snapshot(), b.snapshot(), "nach dem Laden")
	check_equal(g2.logs.size(), mini(40, a.game.logs.size()), "Protokoll (letzte 40 Einträge)")
	# Weiterspielen: beide Spiele müssen sich weiter gleich verhalten (RNG-Zustand, Gegner, Beute)
	for i in range(500, 800):
		a.apply(cmds[i])
		b.apply(cmds[i])
		var sa := a.snapshot()
		var sb := b.snapshot()
		for k in SNAP_KEYS:
			var df := DeepCompare.diff(sa[k], sb[k], "nach Laden, Kommando %d %s.%s" % [i, JSON.stringify(cmds[i]), k], 1e-9)
			if df != "":
				check(false, df)
				return
		check(sa["log"] == sb["log"], "gleiche Protokolltexte")


func test_import_js_codes() -> void:
	for klass in ["brecher", "spaeher", "hacker"]:
		var data: Dictionary = Golden.load_json("playthrough_" + klass)
		var last: Dictionary = data["snapshots"][data["snapshots"].size() - 1]
		var d: Variant = SaveCodec.decode(Golden.load_text("save_%s.txt" % klass))
		check(d is Dictionary, "%s: JS-Code lesbar" % klass)
		if not (d is Dictionary):
			continue
		var g := Game.new()
		check_equal(SaveCodec.load_into(g, d), "", "%s: JS-Code lädt" % klass)
		check_equal(g.mode, "play", "%s: Modus nach Laden" % klass)
		var pt := Playthrough.new(g)
		_same(last, pt.snapshot(), "JS-Spielstand " + klass)


func test_bad_codes() -> void:
	check(SaveCodec.decode("%%%") == null, "Müll ist kein Spielstand")
	check(SaveCodec.decode(Marshalls.utf8_to_base64("{\"v\": 2}")) is Dictionary, "falsche Version wird erst beim Laden abgelehnt")
	var g := Game.new()
	check(SaveCodec.load_into(g, {"v": 2}) != "", "Version 2 abgelehnt")
	check(SaveCodec.load_into(g, null) != "", "null abgelehnt")


func test_validate_rejects_broken_saves_without_touching_game() -> void:
	var data: Dictionary = Golden.load_json("playthrough_brecher")
	var a := Playthrough.new()
	for i in 60:
		a.apply(data["commands"][i])
	var good: Dictionary = SaveCodec.decode(SaveCodec.encode(SaveCodec.serialize(a.game)))
	check_equal(SaveCodec.validate(good), SaveCodec.OK, "gültiger Spielstand")
	var broken: Dictionary = good.duplicate(true)
	broken.erase("levels")
	check(SaveCodec.validate(broken) != SaveCodec.OK, "fehlende Ebenen werden erkannt")
	broken = good.duplicate(true)
	broken["levelId"] = "gibt_es_nicht"
	check(SaveCodec.validate(broken) != SaveCodec.OK, "unbekannte aktuelle Ebene wird erkannt")
	broken = good.duplicate(true)
	broken["levels"][0][1]["tiles"].resize(5)
	check(SaveCodec.validate(broken) != SaveCodec.OK, "falsche Kachelanzahl wird erkannt")
	var g := Game.new()
	g.new_game({"classId": "hacker", "seed": 5})
	var before := g.player.hp
	var rng_before := g.rng.s
	check(SaveCodec.load_into(g, broken) != SaveCodec.OK, "kaputter Spielstand wird abgelehnt")
	check_equal(g.rng.s, rng_before, "Spiel blieb beim Fehler unverändert (RNG)")
	check_equal(g.player.hp, before, "Spiel blieb beim Fehler unverändert (LP)")
	check_equal(g.player.class_id, "hacker", "Spiel blieb beim Fehler unverändert (Klasse)")
