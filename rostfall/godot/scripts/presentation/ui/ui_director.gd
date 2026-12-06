class_name UiDirector
extends Node
## Vermittler zwischen Spielereignissen, Fenstern und Spielbefehlen (Screens, UI und Dialogs in JS): öffnet Titel, Menü, Rucksack,
## Charakter, Aufgaben, NPC-Dialoge, Game Over und Sieg und führt Neues Spiel, Fortsetzen, Code-Import und Respawn aus. Die Fenster
## selbst dürfen Spielbefehle geben (Game/Services/QuestLog), melden aber Spielstart, Laden, Moduswechsel und Titel per Signal hierher.

const WAKE_DELAY := 0.9
const VICTORY_DELAY := 1.5

signal options_changed(options: Dictionary)
## Der Spieler wirft einen Gegenstand: die Eingabe startet den Zielmodus.
signal throw_requested(item: Dictionary)

var _game: Game
var _services: Services
var _store: Store
var _atlas: ArtAtlas
var _tip: TooltipLayer
var _windows: WindowManager
var _hud: Hud
var _scope := SignalScope.new()
var _rng := RandomNumberGenerator.new()


func _init(game: Game, services: Services, store: Store, atlas: ArtAtlas, tip: TooltipLayer, windows: WindowManager, hud: Hud) -> void:
	_game = game
	_services = services
	_store = store
	_atlas = atlas
	_tip = tip
	_windows = windows
	_hud = hud
	_rng.randomize()
	_scope.bind(game.events.dialog, _on_dialog)
	_scope.bind(game.events.gameover, _on_game_over)
	_scope.bind(game.events.victory, _on_victory)


func _exit_tree() -> void:
	_scope.release()


# ------------------------------------------------------------------------------- Fenster

## Schaltet Rucksack, Charakter, Aufgaben oder Menü um (UI.toggle in JS).
func toggle(window_id: String) -> void:
	if _windows.current_id() == window_id:
		_windows.close()
		return
	if window_id == "menu":
		_open_menu()
		return
	if _game.mode != Game.MODE_PLAY:
		return
	match window_id:
		"inventory":
			var inv := InventoryWindow.new(_game, _atlas, _tip)
			inv.throw_requested.connect(func(item: Dictionary) -> void:
				_windows.close_silently()
				throw_requested.emit(item))
			_windows.open(inv)
		"character":
			_windows.open(CharacterWindow.new(_game, _atlas, _tip))
		"quests":
			_windows.open(QuestsWindow.new(_game))
		_:
			push_warning("UiDirector.toggle: unbekanntes Fenster „%s“" % window_id)


## Esc ohne Zielmodus: offenes Fenster schließen oder, im Spiel, das Menü öffnen.
func escape() -> void:
	if _windows.is_open():
		_windows.dismiss()
	elif _game.mode == Game.MODE_PLAY:
		_open_menu()


func _open_menu() -> void:
	var menu := MenuWindow.new(_store)
	menu.options_changed.connect(func(o: Dictionary) -> void: options_changed.emit(o))
	menu.load_requested.connect(func() -> void:
		var err := _store.load_save()
		if err == SaveCodec.OK:
			_windows.close_silently()
			_hud.reset_log(_game.logs)
			_hud.refresh()
		else:
			menu.set_note(err))
	menu.title_requested.connect(func() -> void:
		_store.save()
		_game.set_mode(Game.MODE_MENU)
		show_title())
	_windows.open(menu)


func _on_dialog(p: Dictionary) -> void:
	_windows.open(NpcDialog.new(_game, _services, _store, _atlas, _tip, String(p["npc"]), _rng))


# ------------------------------------------------------------------------------- Titel und Spielstart

func show_title() -> void:
	var win := TitleWindow.new(_atlas, _tip, _store.has_save(), _rng)
	win.start_requested.connect(_on_start)
	win.continue_requested.connect(func() -> void: _after_load(_store.load_save(), win))
	win.import_requested.connect(func(code: String) -> void: _after_load(_store.import_code(code), win))
	_windows.open(win)


func _on_start(class_id: String, hero_name: String, difficulty: String) -> void:
	_game.new_game({"classId": class_id, "name": hero_name, "difficulty": difficulty})
	_begin()


func _after_load(err: String, title: TitleWindow) -> void:
	if err == SaveCodec.OK:
		_begin()
	else:
		title.show_message(err)


func _begin() -> void:
	_windows.close_silently()
	_hud.reset_log(_game.logs)
	_hud.refresh()
	_store.save()


# ------------------------------------------------------------------------------- Ende

func _on_game_over(_p: Dictionary) -> void:
	await get_tree().create_timer(WAKE_DELAY).timeout
	if _game.mode != Game.MODE_DEAD:
		return
	var win := GameOverWindow.new(_game, _rng)
	win.wake_requested.connect(func() -> void:
		_windows.close_silently()
		_game.respawn()
		_store.save())
	_windows.open(win)


func _on_victory(_p: Dictionary) -> void:
	await get_tree().create_timer(VICTORY_DELAY).timeout
	if _game.mode != Game.MODE_VICTORY:
		return
	var win := VictoryWindow.new(_game)
	win.continue_requested.connect(func() -> void:
		_game.set_mode(Game.MODE_PLAY)
		_windows.close_silently()
		_game.log_text("Die Welt gehört (wieder) euch. Räumt auf – und schaltet bitte die Werbung ab.", "story"))
	win.title_requested.connect(func() -> void:
		_game.set_mode(Game.MODE_MENU)
		show_title())
	_windows.open(win)
