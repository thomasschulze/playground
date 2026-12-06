extends Node
## Kompositionswurzel (src/main.js): baut Spiel, Weltansicht, Eingabe, HUD, Fenster und Audio und verdrahtet sie explizit.
## Beim Start läuft ein Demo-Spiel im Hintergrund, darüber liegt der Titelbildschirm.
## Kommandozeile: `-- --class=brecher|spaeher|hacker --seed=N --level=ruinen:0 --skip-title` (ohne Titel direkt ins Spiel).

const DEMO_SEED := 777

var game: Game
var world: WorldView
var input: InputController
var hud: Hud
var atlas: ArtAtlas
var store: Store
var services: Services
var windows: WindowManager
var tip: TooltipLayer
var director: UiDirector
var audio: AudioDirector
var overlay_state := OverlayState.new()
var _zoom := 0
## Startoptionen (überschreiben die Kommandozeile), z. B. von tools/shot.gd oder Tests gesetzt.
var start_args := {}


func _ready() -> void:
	var args := _parse_args()
	args.merge(start_args, true)
	atlas = ArtAtlas.load_default()
	game = Game.new()
	services = Services.new(game)
	store = Store.new(game, String(args.get("save_path", Store.SAVE_PATH)), String(args.get("options_path", Store.OPTIONS_PATH)))
	world = WorldView.new(game, atlas, overlay_state)
	add_child(world)
	tip = TooltipLayer.new()
	add_child(tip)
	var hud_layer := CanvasLayer.new()
	hud_layer.layer = 10
	add_child(hud_layer)
	hud = Hud.new(game, atlas, tip)
	hud_layer.add_child(hud)
	windows = WindowManager.new()
	add_child(windows)
	input = InputController.new(game, world, overlay_state, windows)
	add_child(input)
	director = UiDirector.new(game, services, store, atlas, tip, windows, hud)
	add_child(director)
	audio = AudioDirector.new(game)
	add_child(audio)
	_wire()
	get_window().size_changed.connect(_on_resize)
	_on_resize()
	_on_options_changed(store.options())
	var skip_title := args.has("skip-title") or args.has("level") or args.has("class")
	game.new_game({"classId": args.get("class", "brecher"), "name": "Rostfall", "seed": int(args.get("seed", DEMO_SEED)), "difficulty": args.get("difficulty", "normal")})
	if args.has("level"):
		game.enter_level(args["level"], "stairs" if args["level"].contains(":") else "spawn", "lager")
	if skip_title:
		hud.reset_log(game.logs)
		hud.refresh()
	else:
		game.set_mode(Game.MODE_MENU)
		director.show_title()
	# Erst jetzt automatisch speichern: Das Demo-Spiel unter dem Titel darf den echten Spielstand nicht überschreiben.
	store.bind_events()


func _wire() -> void:
	input.window_requested.connect(director.toggle)
	input.escape_pressed.connect(director.escape)
	input.hint_changed.connect(hud.set_hint)
	input.hover_tip_changed.connect(_on_hover_tip)
	input.targeting_changed.connect(hud.hotbar.set_active_skill)
	hud.window_pressed.connect(director.toggle)
	hud.skill_pressed.connect(input.begin_skill)
	hud.action_pressed.connect(input.perform)
	director.throw_requested.connect(input.begin_throw)
	director.options_changed.connect(_on_options_changed)
	windows.opened.connect(func(_id: String) -> void: audio.play("click"))


func _on_hover_tip(bbcode: String, screen_pos: Vector2) -> void:
	if bbcode == "":
		tip.hide_tip()
	else:
		tip.show_at(bbcode, screen_pos)


func _on_options_changed(options: Dictionary) -> void:
	audio.apply_options(options)
	world.set_reduced_effects(bool(options.get("reduced", false)))
	_zoom = DisplaySettings.world_zoom(options)
	DisplaySettings.apply(get_window(), options)
	_on_resize()


func _on_resize() -> void:
	var win := get_window()
	var logical := win.get_visible_rect().size
	var factor := float(win.size.x) / logical.x if logical.x > 0.0 else 1.0
	world.resize_to(win.size, factor, _zoom)


func _notification(what: int) -> void:
	if what == NOTIFICATION_WM_CLOSE_REQUEST and store != null:
		store.save()


func _exit_tree() -> void:
	if store != null:
		store.unbind_events()
	if game != null:
		game.dispose()


static func _parse_args() -> Dictionary:
	var out := {}
	for a in OS.get_cmdline_user_args():
		if a.begins_with("--"):
			var eq := a.find("=")
			out[a.substr(2, eq - 2) if eq > 0 else a.substr(2)] = a.substr(eq + 1) if eq > 0 else "1"
	return out
