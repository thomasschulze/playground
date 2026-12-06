extends Node
## Autoload "Session": the presentation's single entry point into the game.
## Owns the running GameSession, re-emits its events as node signals and autosaves.

signal message_posted(text: String)
signal inventory_changed(item_ids: Array[String])
signal scene_changed(scene_id: String)
signal travel_started(origin: Destination, destination: Destination)
signal effect_requested(effect: VisualEffect.Kind)
signal dialog_requested(timeline: String)
signal state_changed
signal game_finished(summary: Dictionary)
## A new or loaded session replaced the previous one; views should rebuild.
signal session_started

const CONTENT_SCRIPT := "res://content/chronos_content.gd"

var _game: GameSession
var _saves := SaveService.new()
var _autosave_pending := false
var _autosave_enabled := true


var view: StateView:
	get: return _game.view if _game else null

var story: Dictionary:
	get: return _game.story if _game else {}

var intro_timeline: String:
	get: return _game.intro_timeline if _game else ""

var ending_timeline: String:
	get: return _game.ending_timeline if _game else ""

var ending_scene_id: String:
	get: return _game.ending_scene_id if _game else ""

var has_save: bool:
	get: return _saves.has_save()


func new_game() -> void:
	_saves.erase()
	_start({})


## A throw-away session (title screen backdrop): never written to the save file.
func start_preview() -> void:
	_start({}, false)


## Continues the autosave; starts a new game when none is readable.
func continue_game() -> void:
	_start(_saves.read())


func look(hotspot_id: String) -> bool:
	return _game.interaction.look(hotspot_id)


func use(hotspot_id: String) -> bool:
	return _game.interaction.use(hotspot_id)


func use_item_on(item_id: String, hotspot_id: String) -> bool:
	return _game.interaction.use_item_on(item_id, hotspot_id)


func combine(first_id: String, second_id: String) -> bool:
	return _game.interaction.combine(first_id, second_id)


func look_item(item_id: String) -> bool:
	return _game.interaction.look_item(item_id)


## Called by the dialog adapter when a timeline emits a signal.
func handle_dialog_signal(signal_name: String) -> bool:
	return _game.interaction.handle_dialog_signal(signal_name)


func _start(saved: Dictionary, autosave := true) -> void:
	_autosave_enabled = autosave
	var content: GameContent = load(CONTENT_SCRIPT).create()
	_game = GameSession.create(content, Time.get_ticks_msec, saved)
	var events := _game.events
	events.message_posted.connect(message_posted.emit)
	events.inventory_changed.connect(inventory_changed.emit)
	events.scene_changed.connect(scene_changed.emit)
	events.travel_started.connect(travel_started.emit)
	events.effect_requested.connect(effect_requested.emit)
	events.dialog_requested.connect(dialog_requested.emit)
	events.game_finished.connect(_on_game_finished)
	events.state_changed.connect(_on_state_changed)
	session_started.emit()


func _on_state_changed() -> void:
	state_changed.emit()
	if not _autosave_pending:
		_autosave_pending = true
		_autosave.call_deferred()


func _autosave() -> void:
	_autosave_pending = false
	if _game and _autosave_enabled and not _game.view.is_finished:
		_saves.write(_game.snapshot())


func _on_game_finished(summary: Dictionary) -> void:
	_saves.erase()
	game_finished.emit(summary)
