extends Node
## Kompositionswurzel (src/main.js): baut Spiel, Weltansicht, Eingabe und HUD und verdrahtet sie explizit.
## Phase 5: startet direkt ein neues Spiel (Titel, Klassenwahl und Fenster folgen in Phase 6).
## Kommandozeile: `-- --class=brecher|spaeher|hacker --seed=N --level=ruinen:0`

var game: Game
var world: WorldView
var input: InputController
var hud: DebugHud
var atlas: ArtAtlas
var overlay_state := OverlayState.new()
## Startoptionen (überschreiben die Kommandozeile), z. B. von tools/shot.gd gesetzt.
var start_args := {}


func _ready() -> void:
	var args := _parse_args()
	args.merge(start_args, true)
	atlas = ArtAtlas.load_default()
	game = Game.new()
	world = WorldView.new(game, atlas, overlay_state)
	add_child(world)
	input = InputController.new(game, world, overlay_state)
	add_child(input)
	hud = DebugHud.new(game, overlay_state)
	add_child(hud)
	input.hint_changed.connect(hud.set_hint)
	get_window().size_changed.connect(_on_resize)
	_on_resize()
	game.new_game({"classId": args.get("class", "brecher"), "name": "Rostfall", "seed": int(args.get("seed", 0)), "difficulty": args.get("difficulty", "normal")})
	if args.has("level"):
		game.enter_level(args["level"], "stairs" if args["level"].contains(":") else "spawn", "lager")


func _on_resize() -> void:
	world.resize_to(get_window().size)


func _exit_tree() -> void:
	if game != null:
		game.dispose()


static func _parse_args() -> Dictionary:
	var out := {}
	for a in OS.get_cmdline_user_args():
		if a.begins_with("--") and a.contains("="):
			out[a.substr(2, a.find("=") - 2)] = a.substr(a.find("=") + 1)
	return out
