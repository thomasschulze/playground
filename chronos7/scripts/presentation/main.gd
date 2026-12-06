class_name Main
extends Node
## Main scene: builds the presentation (room host, HUD, overlays, effects, audio, dialog) and runs the
## mode flow title → play ⇄ menu/travel → ending. What the pointer means is decided by VerbResolver;
## this script only routes input to it.
##
## Mouse/touch: left click = use (or use the carried item), right click / long press = look,
## cursor at the top edge / I / bag icon = inventory, H = hotspots, Esc = drop item / menu, F11 = fullscreen.
## Screenshot mode for tooling: `godot --path . -- --shot=<title|intro|lab|cockpit|inventory|travel> --out=file.png`

enum Mode { TITLE, PLAY, MENU, TRAVEL, ENDING }

var mode := Mode.TITLE

var _room_host: Node2D
var _room: RoomView
var _overlay: HotspotOverlay
var _hover: HoverLabel
var _subtitles: Subtitles
var _inventory: InventoryBar
var _corners: CornerIcons
var _cursor: GameCursor
var _travel: TravelEffect
var _fx: ScreenFx
var _audio: AudioDirector
var _dialog: DialogBridge
var _screens: CanvasLayer
var _title: TitleScreen
var _menu: MenuPanel

var _verbs := VerbResolver.new(Session)
var _press := PressGesture.new()
var _pointer := Vector2(240, 135)
var _pending_ending: Dictionary = {}
var _hotspots_toggled := false
var _item_count := 0
var _changing_room := false
var _shot: ShotDirector


func _ready() -> void:
	GameSettings.apply_scale_mode(get_tree())
	_build()
	_connect_session()
	var shot := _arg("shot")
	if not shot.is_empty():
		_shot = ShotDirector.new(self)  # keep a reference: the coroutine dies with its object
		_shot.run(shot, _arg("out", "user://shot.png"))
		return
	_show_title()


# ---- composition -----------------------------------------------------------------------------
func _build() -> void:
	_room_host = Node2D.new()
	_room_host.name = "RoomHost"
	add_child(_room_host)
	_overlay = HotspotOverlay.new()
	_overlay.z_index = 50
	add_child(_overlay)
	var hud := CanvasLayer.new()
	hud.layer = 10
	add_child(hud)
	_subtitles = Subtitles.new()
	hud.add_child(_subtitles)
	_hover = HoverLabel.new()
	hud.add_child(_hover)
	_inventory = InventoryBar.new()
	hud.add_child(_inventory)
	_inventory.item_pressed.connect(_on_item_pressed)
	_inventory.item_hovered.connect(func(_id: String) -> void: _update_hover())
	_corners = CornerIcons.new()
	hud.add_child(_corners)
	_corners.bag_pressed.connect(func() -> void: _inventory.toggle())
	_corners.hotspots_pressed.connect(func() -> void:
		_hotspots_toggled = not _hotspots_toggled
		_overlay.active = _hotspots_toggled)
	_corners.sound_pressed.connect(func() -> void:
		_audio.muted = not _audio.muted
		GameSettings.set_value("muted", _audio.muted)
		_corners.set_sound(not _audio.muted))
	_corners.menu_pressed.connect(_open_menu)
	_fx = ScreenFx.new()
	_fx.shake_target = _room_host
	add_child(_fx)
	_travel = TravelEffect.new()
	add_child(_travel)
	_screens = CanvasLayer.new()
	_screens.layer = 30
	add_child(_screens)
	_cursor = GameCursor.new()
	add_child(_cursor)
	_audio = AudioDirector.new()
	add_child(_audio)
	_audio.muted = GameSettings.get_value("muted", false)
	_corners.set_sound(not _audio.muted)
	_dialog = DialogBridge.new()
	add_child(_dialog)
	_dialog.started.connect(func(_t: String) -> void:
		_hover.clear()
		_cursor.set_shape(GameCursor.Shape.NORMAL)
		_subtitles.clear()
		_subtitles.paused = true)
	_dialog.ended.connect(_on_dialog_ended)
	_verbs.carried_changed.connect(func(item_id: String) -> void:
		_inventory.selected_item = item_id
		_cursor.set_item(item_id)
		_update_hover())


func _connect_session() -> void:
	Session.session_started.connect(_on_session_started)
	Session.scene_changed.connect(_on_scene_changed)
	Session.message_posted.connect(func(text: String) -> void: _subtitles.say(text))
	Session.inventory_changed.connect(_on_inventory_changed)
	Session.travel_started.connect(_on_travel_started)
	Session.effect_requested.connect(_on_effect_requested)
	Session.game_finished.connect(func(summary: Dictionary) -> void: _pending_ending = summary)


# ---- mode flow -------------------------------------------------------------------------------
func _show_title() -> void:
	mode = Mode.TITLE
	_set_hud_visible(false)
	Session.start_preview()
	_audio.play_music(AudioDirector.MUSIC["title"])
	_title = TitleScreen.new()
	_screens.add_child(_title)
	_title.start_pressed.connect(func() -> void: _begin(true))
	_title.continue_pressed.connect(func() -> void: _begin(false))


func _begin(fresh: bool, intro := true) -> void:
	_title = null
	for child in _screens.get_children():
		child.queue_free()
	_verbs.drop()
	_pending_ending = {}
	_subtitles.clear()
	if fresh:
		Session.new_game()
	else:
		Session.continue_game()
	mode = Mode.PLAY
	_set_hud_visible(true)
	if fresh and intro and not Session.intro_timeline.is_empty():
		_dialog.start(Session.intro_timeline)


func _set_hud_visible(on: bool) -> void:
	_corners.visible = on
	_inventory.visible = on
	if not on:
		_inventory.close()
		_hover.clear()


func _open_menu() -> void:
	if mode != Mode.PLAY or _menu:
		return
	mode = Mode.MENU
	_menu = MenuPanel.new()
	_screens.add_child(_menu)
	_menu.resume_pressed.connect(_close_menu)
	_menu.new_game_pressed.connect(func() -> void:
		_close_menu()
		_begin(true))


func _close_menu() -> void:
	if _menu:
		_menu.queue_free()
		_menu = null
	if mode == Mode.MENU:
		mode = Mode.PLAY


func _on_session_started() -> void:
	_inventory.set_items(Session.view.items)
	_item_count = Session.view.items.size()
	_load_room(Session.view.scene_id)


func _on_scene_changed(scene_id: String) -> void:
	if mode == Mode.TRAVEL:
		return  # swapped under the tunnel
	_change_room(scene_id)


func _change_room(scene_id: String) -> void:
	if _changing_room:
		return
	_changing_room = true
	await _fx.fade_out(0.14)
	_load_room(scene_id)
	_changing_room = false
	await _fx.fade_in(0.22)


func _load_room(scene_id: String) -> void:
	if _room:
		_room.queue_free()
		_room = null
	if RoomCatalog.has_room(scene_id):
		_room = RoomCatalog.instantiate(scene_id)
		_room_host.add_child(_room)
	else:
		push_error("Kein Raum für Szene %s (%s)" % [scene_id, RoomCatalog.path_for(scene_id)])
	_overlay.room = _room
	_audio.music_for_scene(scene_id)
	_update_hover()


func _on_inventory_changed(item_ids: Array[String]) -> void:
	_inventory.set_items(item_ids)
	if not item_ids.has(_verbs.carried):
		_verbs.drop()
	if item_ids.size() > _item_count and mode == Mode.PLAY:
		_audio.play_sfx("pickup")
		if not _inventory.is_open:
			_inventory.open()
			get_tree().create_timer(1.4).timeout.connect(func() -> void:
				if not _inventory.pinned and not _inventory.contains(_pointer):
					_inventory.close())
	_item_count = item_ids.size()


func _on_travel_started(origin: Destination, destination: Destination) -> void:
	mode = Mode.TRAVEL
	_verbs.drop()
	_subtitles.paused = true
	_hover.clear()
	_inventory.close()
	_audio.play_sfx("travel")
	_travel.covered.connect(func() -> void:
		if _room:
			_room.refresh(Session.view), CONNECT_ONE_SHOT)
	await _travel.play(origin, destination)
	_subtitles.paused = false
	if not _pending_ending.is_empty():
		_start_ending()
	else:
		mode = Mode.PLAY


func _start_ending() -> void:
	mode = Mode.ENDING
	_set_hud_visible(false)
	if not Session.ending_scene_id.is_empty():
		_load_room(Session.ending_scene_id)
	_subtitles.clear()
	if Session.ending_timeline.is_empty():
		_show_ending_screen()
	else:
		_dialog.start(Session.ending_timeline)


func _show_ending_screen() -> void:
	var screen := EndingScreen.new()
	_screens.add_child(screen)
	screen.show_summary(_pending_ending)
	screen.restart_pressed.connect(func() -> void:
		screen.queue_free()
		_begin(true))


func _on_dialog_ended(timeline: String) -> void:
	_subtitles.paused = mode == Mode.TRAVEL
	_update_hover()
	if mode == Mode.ENDING and timeline == Session.ending_timeline:
		_show_ending_screen()


func _on_effect_requested(effect: VisualEffect.Kind) -> void:
	match effect:
		VisualEffect.Kind.LIGHTNING:
			_fx.lightning()
			_audio.play_sfx("thunder")
		VisualEffect.Kind.SCREEN_SHAKE:
			_fx.shake(4.0)
		VisualEffect.Kind.FLASH:
			_fx.flash()


# ---- input routing ---------------------------------------------------------------------------
func _unhandled_input(event: InputEvent) -> void:
	if event.is_action_pressed("toggle_fullscreen"):
		GameSettings.toggle_fullscreen(get_tree())
		return
	if mode == Mode.MENU and event.is_action_pressed("deselect"):
		_close_menu()
		return
	if not _accepts_play_input():
		return
	if event.is_action_pressed("toggle_inventory"):
		_inventory.toggle()
	elif event.is_action_pressed("show_hotspots"):
		_overlay.active = true
	elif event.is_action_released("show_hotspots"):
		_overlay.active = _hotspots_toggled
	elif event.is_action_pressed("deselect"):
		if not _verbs.carried.is_empty():
			_verbs.drop()
		else:
			_open_menu()
	elif event is InputEventMouseMotion:
		_pointer = (event as InputEventMouseMotion).position
		_inventory.track_pointer(_pointer)
		_update_hover()
	elif event is InputEventMouseButton:
		_on_mouse_button(event as InputEventMouseButton)


func _on_mouse_button(mb: InputEventMouseButton) -> void:
	_pointer = mb.position
	if mb.button_index == MOUSE_BUTTON_LEFT:
		if mb.pressed:
			_press.press(mb.position)
		elif _press.is_pressed:
			var verb := _press.release(mb.position)
			if not _subtitles.skip():
				_act(_room_target(mb.position), verb)
	elif mb.button_index == MOUSE_BUTTON_RIGHT and mb.pressed:
		if not _subtitles.skip():
			_act(_room_target(mb.position), VerbResolver.Verb.LOOK)


func _on_item_pressed(item_id: String, verb: VerbResolver.Verb) -> void:
	if _accepts_play_input() and not _subtitles.skip():
		_act(VerbResolver.Target.item(item_id), verb)


func _act(target: VerbResolver.Target, verb: VerbResolver.Verb) -> void:
	if _inventory.contains(_pointer) and target.kind != VerbResolver.Target.Kind.ITEM:
		return  # clicks on the open bar's background do nothing
	var resolution := _verbs.resolve(target, verb)
	if not resolution.sfx.is_empty():
		_audio.play_sfx(resolution.sfx)
	resolution.perform()
	_update_hover()


func _update_hover() -> void:
	if _hover == null:
		return
	if not _accepts_play_input() or Session.view == null:
		_hover.clear()
		_cursor.set_shape(GameCursor.Shape.NORMAL)
		return
	var target := VerbResolver.Target.item(_inventory.hovered_item)
	if target.kind == VerbResolver.Target.Kind.NONE:
		target = _room_target(_pointer)
	var resolution := _verbs.resolve(target)
	_hover.top = InventoryBar.HEIGHT + 2.0 if _inventory.is_open else 2.0
	_hover.show_text(resolution.label, _pointer, resolution.highlight)
	_cursor.set_shape(resolution.cursor)


func _room_target(pos: Vector2) -> VerbResolver.Target:
	if _room == null or _inventory.contains(pos):
		return VerbResolver.Target.nothing()
	return VerbResolver.Target.hotspot(_room.hotspot_id_at(pos))


func _accepts_play_input() -> bool:
	return mode == Mode.PLAY and not _dialog.is_active


func _arg(name: String, fallback := "") -> String:
	for a in OS.get_cmdline_user_args() + OS.get_cmdline_args():
		if a.begins_with("--%s=" % name):
			return a.split("=", true, 1)[1]
	return fallback


# ---- tooling API (ShotDirector) --------------------------------------------------------------
var room: RoomView:
	get: return _room
var inventory: InventoryBar:
	get: return _inventory
var travel: TravelEffect:
	get: return _travel
var subtitles: Subtitles:
	get: return _subtitles
var dialog: DialogBridge:
	get: return _dialog


func show_title_for_tooling() -> void:
	_show_title()


func begin_for_tooling(fresh: bool, intro := true) -> void:
	_begin(fresh, intro)


func carry_for_tooling(item_id: String) -> void:
	_verbs.carry(item_id)


## Moves the pointer as if the mouse were there.
func simulate_pointer(pos: Vector2) -> void:
	_pointer = pos
	_cursor.move_to(pos)
	_update_hover()
