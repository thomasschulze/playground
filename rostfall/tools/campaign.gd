extends SceneTree
## Kampagnen-Bot: führt EINEN Helden nacheinander durch Ruinen → Fabrik 7 → Der Kern (mit dem Bot aus bot.gd) und meldet je Dungeon,
## wie weit er kam. Zweck: Spätspiel und Bosse (Gerd, MAMA) automatisiert prüfen und Balance-Kennzahlen sammeln.
## Aufruf: godot --headless --path . -s tools/campaign.gd -- [klasse] [seed] [max_züge_je_dungeon] [ohne]
## Zwischen den Dungeons (und nach jedem Tod) geht der Held ins Lager: Beute anlegen, Überflüssiges verkaufen, beim Händler kaufen,
## beim Schmied aufrüsten, Heilmittel auffüllen (BotGear). Mit dem 4. Argument `ohne` bleibt er so karg wie der alte Bot.

const Bot = preload("res://tools/bot.gd")
const DUNGEONS := ["ruinen", "fabrik", "kern"]


func _initialize() -> void:
	var args := OS.get_cmdline_user_args()
	var cls: String = args[0] if args.size() > 0 else "brecher"
	var seed_value := int(args[1]) if args.size() > 1 else 42
	var max_turns := int(args[2]) if args.size() > 2 else 6000
	var shop := not (args.size() > 3 and args[3] == "ohne")
	run(cls, seed_value, max_turns, shop, true)
	quit()


static func run(cls: String, seed_value: int, max_turns: int, shop: bool = true, verbose: bool = false) -> Dictionary:
	var g := Game.new()
	g.new_game({"classId": cls, "name": "Kampagne", "seed": seed_value})
	var lines: Array[String] = []
	var victory := false
	var reached := ""
	for d: String in DUNGEONS:
		var st := Bot.new_state(shop)
		if shop:
			BotGear.town_visit(g)
		g.enter_level("%s:0" % d, "stairs", "lager")
		var result := Bot.PLAY_CONTINUE
		var turns := 0
		while turns < max_turns:
			result = Bot.play_turn(g, d, st)
			turns += 1
			if result != Bot.PLAY_CONTINUE:
				break
		var pl := g.player
		reached = g.level.id
		lines.append("%s %-7s Züge %5d  Ebene %-9s Stufe %2d  LP %3d/%3d  Kills %3d  Tode %d  %s" % [cls, d, turns, g.level.id, pl.level, pl.hp, pl.max_hp, g.stats["kills"], st["deaths"], _verdict(result, g, d)])
		if verbose:
			print(lines[-1])
		if result == Bot.PLAY_VICTORY:
			victory = true
			break
		if result != Bot.PLAY_CLEARED:
			break  # Dungeon nicht geschafft (Zeit oder zu viele Tode) – weiter wäre sinnlos
		g.enter_level("lager", "spawn")
		Services.new(g).rest()
	return {"lines": lines, "victory": victory, "reached": reached, "game": g}


static func _verdict(result: int, g: Game, dungeon: String) -> String:
	if result == Bot.PLAY_VICTORY:
		return "SIEG"
	if result == Bot.PLAY_CLEARED:
		return "Dungeon geschafft (Boss besiegt: %s)" % str(g.flags["bossKilled"].keys())
	return "nicht geschafft (Zeitlimit)"
