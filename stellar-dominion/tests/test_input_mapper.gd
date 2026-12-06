extends TestCase
## InputMapper mit synthetischen InputEvents: Tasten (über die Input-Actions), Maus, Doppelklick, Touch.


class Clock:
	extends RefCounted
	var t := 100.0

	func now() -> float:
		return t


func _key(keycode: Key, pressed := true, mods: Dictionary = {}) -> InputEventKey:
	var e := InputEventKey.new()
	e.physical_keycode = keycode
	e.keycode = keycode
	e.pressed = pressed
	e.ctrl_pressed = mods.get("ctrl", false)
	e.shift_pressed = mods.get("shift", false)
	return e


func _mouse(button: MouseButton, pressed: bool, pos: Vector2, mods: Dictionary = {}) -> InputEventMouseButton:
	var e := InputEventMouseButton.new()
	e.button_index = button
	e.pressed = pressed
	e.position = pos
	e.shift_pressed = mods.get("shift", false)
	return e


func _motion(pos: Vector2) -> InputEventMouseMotion:
	var e := InputEventMouseMotion.new()
	e.position = pos
	return e


func _touch(index: int, pressed: bool, pos: Vector2) -> InputEventScreenTouch:
	var e := InputEventScreenTouch.new()
	e.index = index
	e.pressed = pressed
	e.position = pos
	return e


func _drag(index: int, pos: Vector2) -> InputEventScreenDrag:
	var e := InputEventScreenDrag.new()
	e.index = index
	e.position = pos
	return e


func _mapper(r: UiTestRig) -> InputMapper:
	var m := InputMapper.new(r.input)
	m.bind_game(r.controller)
	return m


func _click(m: InputMapper, pos: Vector2, button: MouseButton = MOUSE_BUTTON_LEFT) -> void:
	m.handle_input(_motion(pos))
	m.handle_input(_mouse(button, true, pos))
	m.handle_input(_mouse(button, false, pos))


func test_actions_resolve_to_hotkeys() -> void:
	# Die Actions aus project.godot müssen auf die Spieltasten zeigen (inklusive der Zweitbelegungen des JS-Originals).
	var m := InputMapper.new()
	var expected := {
		KEY_S: UiActions.STOP, KEY_A: UiActions.ATTACK_MOVE, KEY_D: UiActions.DEPLOY, KEY_H: UiActions.HOME_BASE,
		KEY_HOME: UiActions.HOME_BASE, KEY_SPACE: UiActions.LAST_ALERT, KEY_P: UiActions.PAUSE, KEY_ESCAPE: UiActions.MENU,
		KEY_F1: UiActions.HELP, KEY_KP_ADD: UiActions.SPEED_UP, KEY_EQUAL: UiActions.SPEED_UP, KEY_BRACKETRIGHT: UiActions.SPEED_UP,
		KEY_KP_SUBTRACT: UiActions.SPEED_DOWN, KEY_MINUS: UiActions.SPEED_DOWN, KEY_SLASH: UiActions.SPEED_DOWN,
		KEY_LEFT: UiActions.SCROLL_LEFT, KEY_RIGHT: UiActions.SCROLL_RIGHT, KEY_UP: UiActions.SCROLL_UP, KEY_DOWN: UiActions.SCROLL_DOWN,
		KEY_0: &"group_0", KEY_1: &"group_1", KEY_9: &"group_9",
	}
	for kc: Key in expected:
		check_equal(m.action_for(_key(kc)), expected[kc], "Taste %s" % OS.get_keycode_string(kc))
	check_equal(m.action_for(_key(KEY_F5)), &"", "unbelegte Taste")
	check_equal(m.action_for(_key(KEY_X)), &"", "X ist keine Aktion")


func test_project_actions_exist_and_match() -> void:
	for action in UiActions.HOTKEYS:
		check(InputMap.has_action(action), "Action %s in project.godot" % action)
	for action in UiActions.GROUP_ACTIONS:
		check(InputMap.has_action(action), "Action %s in project.godot" % action)
	check_equal(UiActions.GROUP_ACTIONS.size(), 10, "Gruppen 0 bis 9")
	check(_key(KEY_S).is_action(&"stop"), "S = stop")
	check(_key(KEY_1, true, { "ctrl": true }).is_action(&"group_1"), "Strg+1 trifft group_1")
	check(_key(KEY_KP_ADD).is_action(&"speed_up"), "Num + = speed_up")
	check(not _key(KEY_X).is_action(&"stop"), "X ist nicht stop")


func test_key_events_carry_action_key_and_text() -> void:
	var r := UiTestRig.new()
	var m := _mapper(r)
	var seen: Array[UiInputEvent] = []
	m.bind_menu(func(ev: UiInputEvent) -> bool:
		seen.append(ev)
		return false)
	var e := _key(KEY_S)
	e.unicode = "s".unicode_at(0)
	m.handle_input(e)
	m.handle_input(_key(KEY_3, true, { "ctrl": true }))
	m.handle_input(_key(KEY_ENTER, false))
	check_equal(seen.size(), 3, "drei Ereignisse")
	check_equal(seen[0].kind, UiInputEvent.Kind.KEY_DOWN, "Art")
	check_equal(seen[0].key, KEY_S, "Tastencode")
	check_equal(seen[0].action, UiActions.STOP, "Aktion")
	check_equal(seen[0].text, "s", "Zeichen")
	check_equal(seen[1].action, UiActions.GROUP, "Kontrollgruppe als Aktion")
	check_equal(seen[1].index, 3, "Gruppennummer")
	check(seen[1].ctrl, "Strg")
	check_equal(seen[2].kind, UiInputEvent.Kind.KEY_UP, "Loslassen")
	check_equal(seen[2].action, &"", "Enter ist keine Spielaktion")


func test_hotkeys_reach_controller() -> void:
	var r := UiTestRig.new()
	var m := _mapper(r)
	var tank := r.world.add_unit("tank", 0, 4.5, 4.5)
	r.selection.set_ids([tank.id])
	check(m.handle_input(_key(KEY_S)), "S verbraucht")
	check_equal(r.issued, [{ "type": Protocol.Command.STOP, "ids": [tank.id] }], "Stopp")
	m.handle_input(_key(KEY_S, false))
	m.handle_input(_key(KEY_A))
	check_equal(r.controller.mode_kind(), InteractionMode.Kind.ATTACK_MOVE, "A: Angriffsbewegung")
	check(m.handle_input(_key(KEY_ESCAPE)), "Esc beendet den Modus")
	check_equal(r.controller.mode_kind(), InteractionMode.Kind.NORMAL, "normal")
	var mcv := r.world.add_unit("mcv", 0, 20.5, 20.5)
	r.selection.set_ids([mcv.id])
	m.handle_input(_key(KEY_D))
	check_equal(r.issued[1], { "type": Protocol.Command.DEPLOY, "id": mcv.id }, "D entfaltet")
	r.selection.set_ids([tank.id])
	m.handle_input(_key(KEY_1, true, { "ctrl": true }))
	r.selection.clear()
	m.handle_input(_key(KEY_1))
	check_equal(r.selection.id_list(), [tank.id], "Strg+1 speichert, 1 wählt")
	r.selection.clear()
	m.handle_input(_key(KEY_2, true, { "shift": true }))
	r.selection.set_ids([tank.id])
	m.handle_input(_key(KEY_2, true, { "shift": true }))
	r.selection.clear()
	m.handle_input(_key(KEY_2))
	check_equal(r.selection.id_list(), [tank.id], "Shift+2 speichert")
	r.controller.note_alert(Vector2(50, 50))
	m.handle_input(_key(KEY_SPACE))
	check(r.camera.x > 0.0, "Leertaste springt zum Alarm")
	m.handle_input(_key(KEY_HOME))
	check(r.camera.x == 0.0 or r.camera.x < 50.0 * 24.0 - 248.0, "Pos1 zur Basis")


func test_scene_keys_signal() -> void:
	var r := UiTestRig.new()
	var m := _mapper(r)
	var seen: Array[InputMapper.SceneKey] = []
	m.scene_key.connect(func(k: InputMapper.SceneKey) -> void: seen.append(k))
	m.handle_input(_key(KEY_ESCAPE))
	m.handle_input(_key(KEY_P))
	m.handle_input(_key(KEY_F1))
	m.handle_input(_key(KEY_KP_ADD))
	m.handle_input(_key(KEY_EQUAL))
	m.handle_input(_key(KEY_BRACKETRIGHT))
	m.handle_input(_key(KEY_KP_SUBTRACT))
	m.handle_input(_key(KEY_MINUS))
	m.handle_input(_key(KEY_SLASH))
	check_equal(seen, [InputMapper.SceneKey.MENU, InputMapper.SceneKey.PAUSE, InputMapper.SceneKey.HELP,
			InputMapper.SceneKey.SPEED_UP, InputMapper.SceneKey.SPEED_UP, InputMapper.SceneKey.SPEED_UP,
			InputMapper.SceneKey.SPEED_DOWN, InputMapper.SceneKey.SPEED_DOWN, InputMapper.SceneKey.SPEED_DOWN], "Szenentasten")
	# Esc im Platzierungs-/Angriffsmodus öffnet das Menü NICHT
	var tank := r.world.add_unit("tank", 0, 4.5, 4.5)
	r.selection.set_ids([tank.id])
	seen.clear()
	m.handle_input(_key(KEY_A))
	m.handle_input(_key(KEY_ESCAPE))
	check_equal(seen.size(), 0, "Esc bricht zuerst den Modus ab")
	check_equal(r.controller.mode_kind(), InteractionMode.Kind.NORMAL, "Modus beendet")
	# Loslassen löst nichts aus; Echo wird ignoriert
	m.handle_input(_key(KEY_P, false))
	var echo := _key(KEY_P)
	echo.echo = true
	m.handle_input(echo)
	check_equal(seen.size(), 0, "Loslassen und Echo ignoriert")


func test_paused_and_blocked() -> void:
	var r := UiTestRig.new()
	var m := _mapper(r)
	var seen: Array[InputMapper.SceneKey] = []
	m.scene_key.connect(func(k: InputMapper.SceneKey) -> void: seen.append(k))
	var tank := r.world.add_unit("tank", 0, 4.5, 4.5)
	r.selection.set_ids([tank.id])
	m.set_blocked(InputMapper.BLOCK_PAUSE, true, InputMapper.BlockScope.GAME)
	check(not m.is_fully_blocked() and m.is_game_blocked(), "Pause sperrt nur die Spielsteuerung")
	m.handle_input(_key(KEY_S))
	check(r.issued.is_empty(), "pausiert: keine Spielbefehle")
	m.handle_input(_key(KEY_P))
	check_equal(seen, [InputMapper.SceneKey.PAUSE], "pausiert: Szenentaste wirkt")
	m.set_blocked(InputMapper.BLOCK_PAUSE, false)
	check(not m.is_game_blocked(), "Pause aufgehoben")
	m.set_blocked(&"test", true)
	check(m.is_fully_blocked() and m.is_game_blocked(), "volle Sperre betrifft auch die Spielsteuerung")
	m.handle_input(_key(KEY_P))
	m.handle_input(_key(KEY_S))
	check_equal(seen.size(), 1, "blockiert: nichts")
	check(r.issued.is_empty(), "blockiert: keine Befehle")


func test_pause_is_one_more_blocking_owner() -> void:
	var m := InputMapper.new()
	m.set_blocked(InputMapper.BLOCK_PAUSE, true, InputMapper.BlockScope.GAME)
	m.set_blocked(InputMapper.BLOCK_MISSION_END, true)
	m.set_blocked(InputMapper.BLOCK_MISSION_END, false)
	check(m.is_game_blocked() and not m.is_fully_blocked(), "Missionsende freigeben lässt die Pause bestehen")
	m.set_blocked(InputMapper.BLOCK_PAUSE, false)
	check(not m.is_game_blocked(), "Pause freigeben: alles frei")


func test_blocking_has_one_owner_per_source() -> void:
	var m := InputMapper.new()
	check(not m.is_fully_blocked(), "anfangs frei")
	m.set_blocked(InputMapper.BLOCK_TRANSITION, true)
	m.set_blocked(InputMapper.BLOCK_MISSION_END, true)
	m.set_blocked(InputMapper.BLOCK_MISSION_END, false)
	check(m.is_fully_blocked(), "die Überblendung sperrt weiter, auch wenn das Missionsende freigibt")
	m.set_blocked(InputMapper.BLOCK_TRANSITION, false)
	check(not m.is_fully_blocked(), "ohne Sperrbesitzer frei")


func test_bind_and_unbind_reset_scene_state_atomically() -> void:
	var r := UiTestRig.new()
	var m := _mapper(r)
	var seen: Array[InputMapper.SceneKey] = []
	m.scene_key.connect(func(k: InputMapper.SceneKey) -> void: seen.append(k))
	m.set_blocked(InputMapper.BLOCK_PAUSE, true, InputMapper.BlockScope.GAME)
	m.set_blocked(InputMapper.BLOCK_MISSION_END, true)
	m.set_blocked(InputMapper.BLOCK_TRANSITION, true)
	m.bind_game(r.controller)
	check(m.is_fully_blocked(), "die Überblendung gehört dem SceneManager und bleibt")
	m.set_blocked(InputMapper.BLOCK_TRANSITION, false)
	check(not m.is_fully_blocked() and not m.is_game_blocked(), "Missionsende- und Pause-Sperre der alten Szene sind weg")
	m.handle_input(_key(KEY_P))
	check_equal(seen, [InputMapper.SceneKey.PAUSE], "Szenentasten an")
	var got: Array[UiInputEvent] = []
	m.bind_menu(func(ev: UiInputEvent) -> bool:
		got.append(ev)
		return true)
	m.handle_input(_key(KEY_P))
	check_equal(seen.size(), 1, "Menü: keine Szenentasten (Buchstaben für Textfelder)")
	check_equal(got.size(), 1, "Menü: Vorab-Handler bekommt die Taste")
	m.unbind()
	check(m.handle_input(_key(KEY_S)) == false and got.size() == 1 and r.issued.is_empty(), "nach unbind erreicht nichts mehr eine Szene")


func test_held_keys_and_focus_loss() -> void:
	var r := UiTestRig.new()
	var m := _mapper(r)
	m.handle_input(_key(KEY_LEFT))
	check(m.state.is_action_held(UiActions.SCROLL_LEFT), "Pfeil gehalten")
	var x0 := r.camera.x
	r.camera.center_on_tile(32.0, 32.0)
	x0 = r.camera.x
	r.controller.update(0.1)
	check(r.camera.x < x0, "scrollt nach links")
	m.handle_input(_key(KEY_LEFT, false))
	check(not m.state.is_action_held(UiActions.SCROLL_LEFT), "losgelassen")
	m.handle_input(_key(KEY_UP))
	m.on_focus_lost()
	check(not m.state.is_action_held(UiActions.SCROLL_UP), "Fokusverlust leert Tasten")
	m.handle_input(_key(KEY_SHIFT))
	check(m.state.shift_down, "Shift gemerkt")
	m.handle_input(_key(KEY_SHIFT, false))
	check(not m.state.shift_down, "Shift losgelassen")


func test_mouse_select_move_and_deselect() -> void:
	var r := UiTestRig.new()
	var m := _mapper(r)
	var tank := r.world.add_unit("tank", 0, 6.5, 6.5)
	_click(m, r.camera.tile_to_screen(6.5, 6.5))
	check_equal(r.selection.id_list(), [tank.id], "Linksklick wählt")
	check(m.state.inside, "Zeiger im Fenster")
	_click(m, r.camera.tile_to_screen(12.5, 9.5))
	check_equal(r.issued.size(), 1, "Bodenklick bewegt")
	check_equal(r.issued[0]["type"], Protocol.Command.MOVE, "move")
	_click(m, Vector2(100, 100), MOUSE_BUTTON_RIGHT)
	check_equal(r.selection.size(), 0, "Rechtsklick wählt ab")


func test_mouse_drag_box() -> void:
	var r := UiTestRig.new()
	var m := _mapper(r)
	var a := r.world.add_unit("tank", 0, 3.5, 3.5)
	var b := r.world.add_unit("infantry", 0, 5.5, 4.5)
	m.handle_input(_motion(Vector2(10, 10)))
	m.handle_input(_mouse(MOUSE_BUTTON_LEFT, true, Vector2(10, 10)))
	m.handle_input(_motion(Vector2(60, 60)))
	m.handle_input(_motion(Vector2(180, 150)))
	check(r.controller.drag != null and r.controller.drag.active, "Rahmen aktiv")
	m.handle_input(_mouse(MOUSE_BUTTON_LEFT, false, Vector2(180, 150)))
	var ids := r.selection.id_list()
	ids.sort()
	check_equal(ids, [a.id, b.id], "Rahmenauswahl")
	check(r.issued.is_empty(), "kein Bewegungsbefehl nach Rahmen")


func test_double_click_detection() -> void:
	var r := UiTestRig.new()
	var m := _mapper(r)
	var clock := Clock.new()
	m.clock = clock.now
	var a := r.world.add_unit("tank", 0, 6.5, 6.5)
	var b := r.world.add_unit("tank", 0, 12.5, 8.5)
	var p := r.camera.tile_to_screen(6.5, 6.5)
	_click(m, p)
	check_equal(r.selection.id_list(), [a.id], "erster Klick")
	clock.t += 0.2
	_click(m, p)
	var ids := r.selection.id_list()
	ids.sort()
	check_equal(ids, [a.id, b.id], "Doppelklick wählt alle Panzer")
	# zu langsam: kein Doppelklick
	r.selection.clear()
	clock.t += 5.0
	_click(m, p)
	clock.t += 1.0
	_click(m, p)
	check_equal(r.selection.id_list(), [a.id], "zu langsam")


func test_wheel_goes_to_pre_handler() -> void:
	var r := UiTestRig.new()
	var m := _mapper(r)
	var got: Array[UiInputEvent] = []
	m.bind_game(r.controller, func(ev: UiInputEvent) -> bool:
		if ev.kind == UiInputEvent.Kind.WHEEL:
			got.append(ev)
			return true
		return false)
	check(m.handle_input(_mouse(MOUSE_BUTTON_WHEEL_DOWN, true, Vector2(500, 100))), "Rad verbraucht")
	m.handle_input(_mouse(MOUSE_BUTTON_WHEEL_UP, true, Vector2(500, 100)))
	m.handle_input(_mouse(MOUSE_BUTTON_WHEEL_UP, false, Vector2(500, 100)))
	check_equal(got.size(), 2, "zwei Raddrehungen")
	check_equal(got[0].scroll, 1, "Rad runter")
	check_equal(got[1].scroll, -1, "Rad hoch")
	check_equal(got[0].x, 500.0, "Position")


func test_pre_handler_can_claim_clicks() -> void:
	var r := UiTestRig.new()
	var m := _mapper(r)
	var tank := r.world.add_unit("tank", 0, 6.5, 6.5)
	r.selection.set_ids([tank.id])
	m.bind_game(r.controller, func(ev: UiInputEvent) -> bool: return ev.x >= Layout.SIDEBAR_X)
	_click(m, Vector2(520, 100))
	check(r.issued.is_empty(), "Seitenleiste verbraucht den Klick")
	_click(m, Vector2(200, 100))
	check_equal(r.issued.size(), 1, "Spielfeld wird bewegt")


func test_shift_modifier_from_mouse() -> void:
	var r := UiTestRig.new()
	var m := _mapper(r)
	var a := r.world.add_unit("tank", 0, 6.5, 6.5)
	var b := r.world.add_unit("tank", 0, 9.5, 6.5)
	r.selection.set_ids([a.id])
	var p := r.camera.tile_to_screen(9.5, 6.5)
	m.handle_input(_motion(p))
	m.handle_input(_mouse(MOUSE_BUTTON_LEFT, true, p, { "shift": true }))
	m.handle_input(_mouse(MOUSE_BUTTON_LEFT, false, p, { "shift": true }))
	var ids := r.selection.id_list()
	ids.sort()
	check_equal(ids, [a.id, b.id], "Shift-Klick über Modifikator")
	m.handle_input(_mouse(MOUSE_BUTTON_LEFT, true, p))
	check(not m.state.shift_down, "Shift nach Klick ohne Modifikator gelöscht")


func test_pointer_leaves_window() -> void:
	var r := UiTestRig.new()
	var m := _mapper(r)
	m.handle_input(_motion(Vector2(0, 100)))
	check(m.state.inside, "drin")
	m.on_pointer_left()
	check(not m.state.inside, "draußen")
	m.handle_input(_motion(Vector2(-5, 100)))
	check(not m.state.inside, "außerhalb der Fläche")


func test_position_transform() -> void:
	var r := UiTestRig.new()
	var m := _mapper(r)
	m.position_scale = Vector2(0.5, 0.5)
	m.position_offset = Vector2(10, 0)
	m.handle_input(_motion(Vector2(200, 100)))
	check_equal(m.state.x, 110.0, "x")
	check_equal(m.state.y, 50.0, "y")


func test_touch_tap_moves() -> void:
	var r := UiTestRig.new()
	var m := _mapper(r)
	var tank := r.world.add_unit("tank", 0, 6.5, 6.5)
	r.selection.set_ids([tank.id])
	var p := r.camera.tile_to_screen(12.5, 9.5)
	m.handle_input(_touch(0, true, p))
	check_equal(m.state.pointer_type, InputState.PointerType.TOUCH, "Zeigerart")
	m.handle_input(_touch(0, false, p))
	check_equal(r.issued.size(), 1, "Tippen = Klick")
	check_equal(r.issued[0]["type"], Protocol.Command.MOVE, "move")


func test_touch_long_press_deselects() -> void:
	var r := UiTestRig.new()
	var m := _mapper(r)
	var tank := r.world.add_unit("tank", 0, 6.5, 6.5)
	r.selection.set_ids([tank.id])
	var p := Vector2(150, 150)
	m.handle_input(_touch(0, true, p))
	m.update(0.3)
	check_equal(r.selection.size(), 1, "noch nicht lange genug")
	m.update(0.3)
	check_equal(r.selection.size(), 0, "Langdrücken wählt ab")
	m.handle_input(_touch(0, false, p))
	check(r.issued.is_empty(), "Loslassen danach ohne Befehl")


func test_touch_move_cancels_long_press() -> void:
	var r := UiTestRig.new()
	var m := _mapper(r)
	var tank := r.world.add_unit("tank", 0, 6.5, 6.5)
	r.selection.set_ids([tank.id])
	m.handle_input(_touch(0, true, Vector2(150, 150)))
	m.handle_input(_drag(0, Vector2(190, 190)))
	m.update(1.0)
	check_equal(r.selection.size(), 1, "Bewegung bricht Langdrücken ab")


func test_two_finger_pan() -> void:
	var r := UiTestRig.new()
	var m := _mapper(r)
	r.camera.center_on_tile(32.0, 32.0)
	var tank := r.world.add_unit("tank", 0, 6.5, 6.5)
	r.selection.set_ids([tank.id])
	var x0 := r.camera.x
	m.handle_input(_touch(0, true, Vector2(100, 100)))
	m.handle_input(_touch(1, true, Vector2(140, 100)))
	m.handle_input(_drag(0, Vector2(80, 100)))
	m.handle_input(_drag(1, Vector2(120, 100)))
	check(r.camera.x > x0, "Ziehen nach links scrollt die Karte nach rechts")
	m.update(1.0)
	check_equal(r.selection.size(), 1, "kein Langdrücken beim Scrollen")
	m.handle_input(_touch(0, false, Vector2(80, 100)))
	m.handle_input(_touch(1, false, Vector2(120, 100)))
	check(r.issued.is_empty(), "Scrollen löst keine Befehle aus")


func test_ui_input_event_factories() -> void:
	var down := UiInputEvent.pointer(UiInputEvent.Kind.POINTER_DOWN, 3.0, 4.0, UiInputEvent.ButtonId.RIGHT)
	check_equal(down.position(), Vector2(3, 4), "Position")
	check_equal(down.button, UiInputEvent.ButtonId.RIGHT, "Taste")
	check(not down.is_primary_down(), "Rechtsklick ist keine Primärtaste")
	check(UiInputEvent.pointer(UiInputEvent.Kind.POINTER_DOWN, 0.0, 0.0).is_primary_down(), "Linksklick")
	var wheel := UiInputEvent.wheel(1.0, 2.0, -1)
	check_equal(wheel.kind, UiInputEvent.Kind.WHEEL, "Rad")
	check_equal(wheel.scroll, -1, "Raddrehung")
	var pan := UiInputEvent.pan(5.0, 6.0, Vector2(7, 8))
	check_equal([pan.dx, pan.dy], [7.0, 8.0], "Verschiebung")
	var hot := UiInputEvent.hotkey(UiActions.GROUP, 4)
	check(hot.is_key_press() and hot.action == UiActions.GROUP and hot.index == 4, "Hotkey mit Gruppennummer")
	var k := UiInputEvent.key_down(KEY_ENTER, "x")
	check(k.key == KEY_ENTER and k.text == "x" and k.action == &"", "Taste ohne Aktion")


func test_click_tracker() -> void:
	var clock := Clock.new()
	var t := ClickTracker.new()
	t.clock = clock.now
	check(not t.register_click(Vector2(10, 10)), "erster Klick")
	clock.t += 0.2
	check(t.register_click(Vector2(11, 10)), "zweiter Klick nah und schnell")
	clock.t += 0.2
	check(not t.register_click(Vector2(11, 10)), "danach beginnt der Zähler neu")
	t.begin_press(Vector2(0, 0))
	check(t.is_pressed(), "Drücken gemerkt")
	clock.t += 0.1
	check(not t.register_click(Vector2(50, 0)), "Ziehen zählt nicht")
	t.end_press()
	check(not t.is_pressed(), "Drücken beendet")
