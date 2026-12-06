extends SceneTree
## Screenshot-Werkzeug (Pendant zu tools/shot.mjs): startet die echte Hauptszene, setzt ein Level und speichert ein PNG.
## Braucht ein Fenster mit Renderer, also unter xvfb:
##   xvfb-run -a -s "-screen 0 1280x720x24" godot --path godot --resolution 1280x720 -s tools/shot.gd -- --shot=ruinen:0 --seed=7 --out=/tmp/ruinen0.png
## Optionen: --shot=<lager|ruinen:0|fabrik:1|kern:1|…> --seed=N --class=brecher|spaeher|hacker --out=pfad.png
##           --lineup (alle Gegner-Sprites in Reihen um den Spieler, Lesbarkeitsprüfung auf dem Boden des Bioms)
##           --wait=N (Frames, Standard 90) --explore=N (Auto-Erkunden-Schritte vor dem Foto) --danger (Gefahrenfeld-Test: Gegner kündigt Angriff an)
##           --equip=slot:icon,… (Ausrüstung des Helden, z. B. weapon:axe,body:coat,head:hardhat)
##           --options=<JSON> (Optionen vorbelegen, z. B. Fenstergröße) --page=settings (Unterseite des Menüs)
##           --window=title|inventory|character|quests|menu|dialog:<npc> (öffnet das Fenster vor dem Foto)

const MAIN_SCENE := "res://scripts/presentation/main.tscn"

var _main: Node
var _args := {}
var _frame := 0


func _initialize() -> void:
	for a in OS.get_cmdline_user_args():
		if a.begins_with("--"):
			var eq := a.find("=")
			_args[a.substr(2, eq - 2) if eq > 0 else a.substr(2)] = a.substr(eq + 1) if eq > 0 else "1"
	_main = (load(MAIN_SCENE) as PackedScene).instantiate()
	var start := {"seed": _args.get("seed", "7"), "save_path": "/tmp/rostfall_shot_save.json", "options_path": "/tmp/rostfall_shot_options.json"}
	if _args.get("window", "") != "title":
		start["class"] = _args.get("class", "brecher")
	if _args.has("options"):  # JSON, z. B. --options={"display":0,"resolution":2,"ui_size":2}
		var f := FileAccess.open("/tmp/rostfall_shot_options.json", FileAccess.WRITE)
		f.store_string(String(_args["options"]))
		f.close()
	var shot: String = _args.get("shot", "lager")
	if shot != "lager":
		start["level"] = shot
	_main.start_args = start
	root.add_child(_main)


func _process(_dt: float) -> bool:
	_frame += 1
	var g: Game = _main.game
	if _frame == 3:
		_prepare(g)
	if _frame >= int(_args.get("wait", "90")) + 3:
		_save()
		quit(0)
	return false


func _prepare(g: Game) -> void:
	var steps := int(_args.get("explore", "0"))
	for i in steps:
		if g.explore_step() != Navigator.EXPLORE_OK:
			break
	if _args.has("danger"):
		_stage_danger(g)
	if _args.has("lineup"):
		_stage_lineup(g)
	if _args.has("equip"):  # z. B. --equip=weapon:axe,body:coat,head:hardhat,offhand:riot,feet:combatboots
		for pair in String(_args["equip"]).split(","):
			var kv := pair.split(":")
			g.player.equipment[kv[0]] = {"icon": kv[1], "name": kv[1]}
	if _args.has("window"):
		_open_window(g, String(_args["window"]))


## Öffnet ein Fenster: title, inventory, character, quests, menu oder dialog:<npc> (z. B. dialog:schorsch).
func _open_window(g: Game, id: String) -> void:
	if id == "title":
		return  # der Titel wird von main.gd selbst geöffnet
	if id.begins_with("dialog:"):
		var npc_id := id.substr(7)
		var actor: Actor = null
		for a in g.level.actors:
			if a.kind == "npc" and a.npc == npc_id:
				actor = a
		g.events.dialog.emit({"npc": npc_id, "actor": actor})
	else:
		_main.director.toggle(id)
	if id == "menu" and _args.has("page"):
		_main.windows.current()._goto(String(_args["page"]))  # z. B. --page=settings


## Stellt einen Gegner neben den Spieler, der einen Angriff ankündigt (prüft die Sichtbarkeit der Gefahrenfelder).
func _stage_danger(g: Game) -> void:
	var p := g.player
	for a in g.level.actors:
		if a.kind == "enemy" and a.alive:
			var tiles: Array[Vector2i] = []
			for d in Const.DIRS8:
				tiles.append(Vector2i(p.x + d.x, p.y + d.y))
			tiles.append(Vector2i(p.x, p.y))
			a.pending = {"kind": "blast", "tiles": tiles}
			g.level.visible[a.y * g.level.w + a.x] = 1
			return


## Stellt jeden Gegnertyp (und die NPCs) in Reihen um den Spieler, auf begehbare, sichtbar gemachte Felder.
func _stage_lineup(g: Game) -> void:
	var EnemyTable = load("res://scripts/data/enemies.gd")
	var p := g.player
	var ids: Array = EnemyTable.ENEMIES.keys()
	var rng := Rng.new(3)
	var i := 0
	for dy in range(-6, 7, 2):
		for dx in range(-8, 9, 2):
			if i >= ids.size():
				return
			var x := p.x + dx
			var y := p.y + dy
			if (dx == 0 and dy == 0) or not g.level.is_walkable(x, y) or g.level.actor_at(x, y) != null:
				continue
			var a := Entities.make_enemy(ids[i], 1, x, y, rng, {})
			a.state = "idle"
			g.level.add_actor(a)
			g.level.visible[y * g.level.w + x] = 1
			g.level.explored[y * g.level.w + x] = 1
			i += 1


func _save() -> void:
	var out: String = _args.get("out", "/tmp/shot.png")
	var img := root.get_texture().get_image()
	var err := img.save_png(out)
	print("Screenshot ", out, " ", img.get_size(), " err=", err, " bake_ms=", _main.world.last_bake_ms)
