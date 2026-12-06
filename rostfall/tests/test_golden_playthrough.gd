extends TestCase
## Spielt die Skriptpartien der JS-Version (je ein Kommando, danach ein Snapshot) nach und vergleicht Snapshot für Snapshot –
## Position, LP, Energie, Inventar, Gegnerlisten, RNG-Zustand und Protokolltexte. Bricht pro Partie bei der ersten Abweichung ab.


func _replay(klass: String) -> void:
	var data: Dictionary = Golden.load_json("playthrough_" + klass)
	var cmds: Array = data["commands"]
	var snaps: Array = data["snapshots"]
	check_equal(snaps.size(), cmds.size(), "Snapshots = Kommandos (%s)" % klass)
	var pt := Playthrough.new()
	for i in cmds.size():
		var cmd: Dictionary = cmds[i]
		pt.apply(cmd)
		var snap := pt.snapshot()
		var d := DeepCompare.diff(snaps[i], snap, "snap[%d] nach %s" % [i, JSON.stringify(cmd)], 1e-9)
		if d != "":
			check(false, "%s: %s" % [klass, d])
			return
	var last: Dictionary = snaps[snaps.size() - 1]
	check(true, "")
	print("    %s: %d Kommandos grün, Züge %d, Kills %d, Modus %s" % [klass, cmds.size(), int(last["t"]), int(last["ks"]), last["m"]])


func test_playthrough_brecher() -> void:
	_replay("brecher")


func test_playthrough_spaeher() -> void:
	_replay("spaeher")


func test_playthrough_hacker() -> void:
	_replay("hacker")
