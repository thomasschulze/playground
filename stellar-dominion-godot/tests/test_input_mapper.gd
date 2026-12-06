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
	var m := InputMapper.new(r.controller)
	m.state = r.input
	return m


func _click(m: InputMapper, pos: Vector2, button: MouseButton = MOUSE_BUTTON_LEFT) -> void:
	m.handle_input(_motion(pos))
	m.handle_input(_mouse(button, true, pos))
	m.handle_input(_mouse(button, false, pos))


func test_actions_resolve_to_hotkeys() -> void:
	# Die Actions aus project.godot müssen auf die Spieltasten zeigen.
	var m := InputMapper.new()
	var expected := {
		KEY_S: "KeyS", KEY_A: "KeyA", KEY_D: "KeyD", KEY_H: "KeyH", KEY_SPACE: "Space", KEY_P: "KeyP", KEY_ESCAPE: "Escape",
		KEY_KP_ADD: "NumpadAdd", KEY_KP_SUBTRACT: "NumpadSubtract", KEY_LEFT: "ArrowLeft", KEY_RIGHT: "ArrowRight",
		KEY_UP: "ArrowUp", KEY_DOWN: "ArrowDown", KEY_1: "Digit1", KEY_9: "Digit9", KEY_HOME: "Home", KEY_F1: "F1",
		KEY_EQUAL: "Equal", KEY_BRACKETRIGHT: "BracketRight", KEY_MINUS: "Minus", KEY_SLASH: "Slash", KEY_0: "Digit0",
	}
	for kc: Key in expected:
		check_equal(m.code_for(_key(kc)), expected[kc], "Taste %s" % OS.get_keycode_string(kc))
	check_equal(m.code_for(_key(KEY_F5)), "", "unbelegte Taste")


func test_project_actions_exist_and_match() -> void:
	for action: StringName in InputMapper.ACTION_CODES:
		check(InputMap.has_action(action), "Action %s in project.godot" % action)
	check(_key(KEY_S).is_action(&"stop"), "S = stop")
	check(_key(KEY_1, true, { "ctrl": true }).is_action(&"group_1"), "Strg+1 trifft group_1")
	check(_key(KEY_KP_ADD).is_action(&"speed_up"), "Num + = speed_up")
	check(not _key(KEY_X).is_action(&"stop"), "X ist nicht stop")


func test_hotkeys_reach_controller() -> void:
	var r := UiTestRig.new()
	var m := _mapper(r)
	var tank := r.world.add_unit("tank", 0, 4.5, 4.5)
	r.selection.set_ids([tank.id])
	check(m.handle_input(_key(KEY_S)), "S verbraucht")
	check_equal(r.issued, [{ "type": Protocol.Command.STOP, "ids": [tank.id] }], "Stopp")
	m.handle_input(_key(KEY_S, false))
	m.handle_input(_key(KEY_A))
	check_equal(r.controller.mode_name(), &"attackMove", "A: Angriffsbewegung")
	check(m.handle_input(_key(KEY_ESCAPE)), "Esc beendet den Modus")
	check_equal(r.controller.mode_name(), &"normal", "normal")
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
	r.controller.note_alert(50, 50)
	m.handle_input(_key(KEY_SPACE))
	check(r.camera.x > 0.0, "Leertaste springt zum Alarm")
	m.handle_input(_key(KEY_HOME))
	check(r.camera.x == 0.0 or r.camera.x < 50.0 * 24.0 - 248.0, "Pos1 zur Basis")


func test_scene_keys_signal() -> void:
	var r := UiTestRig.new()
	var m := _mapper(r)
	var seen: Array[StringName] = []
	m.scene_key.connect(func(a: StringName) -> void: seen.append(a))
	m.handle_input(_key(KEY_ESCAPE))
	m.handle_input(_key(KEY_P))
	m.handle_input(_key(KEY_F1))
	m.handle_input(_key(KEY_KP_ADD))
	m.handle_input(_key(KEY_EQUAL))
	m.handle_input(_key(KEY_BRACKETRIGHT))
	m.handle_input(_key(KEY_KP_SUBTRACT))
	m.handle_input(_key(KEY_MINUS))
	m.handle_input(_key(KEY_SLASH))
	check_equal(seen, [&"menu", &"pause", &"help", &"speed_up", &"speed_up", &"speed_up", &"speed_down", &"speed_down", &"speed_down"], "Szenentasten")
	# Esc im Platzierungs-/Angriffsmodus öffnet das Menü NICHT
	var tank := r.world.add_unit("tank", 0, 4.5, 4.5)
	r.selection.set_ids([tank.id])
	seen.clear()
	m.handle_input(_key(KEY_A))
	m.handle_input(_key(KEY_ESCAPE))
	check_equal(seen.size(), 0, "Esc bricht zuerst den Modus ab")
	check_equal(r.controller.mode_name(), &"normal", "Modus beendet")
	# Loslassen löst nichts aus; Echo wird ignoriert
	m.handle_input(_key(KEY_P, false))
	var echo := _key(KEY_P)
	echo.echo = true
	m.handle_input(echo)
	check_equal(seen.size(), 0, "Loslassen und Echo ignoriert")


func test_paused_and_blocked() -> void:
	var r := UiTestRig.new()
	var m := _mapper(r)
	var seen: Array[StringName] = []
	m.scene_key.connect(func(a: StringName) -> void: seen.append(a))
	var tank := r.world.add_unit("tank", 0, 4.5, 4.5)
	r.selection.set_ids([tank.id])
	m.paused = true
	m.handle_input(_key(KEY_S))
	check(r.issued.is_empty(), "pausiert: keine Spielbefehle")
	m.handle_input(_key(KEY_P))
	check_equal(seen, [&"pause"], "pausiert: Szenentaste wirkt")
	m.paused = false
	m.blocked = true
	m.handle_input(_key(KEY_P))
	m.handle_input(_key(KEY_S))
	check_equal(seen.size(), 1, "blockiert: nichts")
	check(r.issued.is_empty(), "blockiert: keine Befehle")


func test_held_keys_and_focus_loss() -> void:
	var r := UiTestRig.new()
	var m := _mapper(r)
	m.handle_input(_key(KEY_LEFT))
	check(m.state.is_key_down("ArrowLeft"), "Pfeil gehalten")
	var x0 := r.camera.x
	r.camera.center_on_tile(32.0, 32.0)
	x0 = r.camera.x
	r.controller.update(0.1)
	check(r.camera.x < x0, "scrollt nach links")
	m.handle_input(_key(KEY_LEFT, false))
	check(not m.state.is_key_down("ArrowLeft"), "losgelassen")
	m.handle_input(_key(KEY_UP))
	m.on_focus_lost()
	check(not m.state.is_key_down("ArrowUp"), "Fokusverlust leert Tasten")
	m.handle_input(_key(KEY_SHIFT))
	check(m.state.is_key_down("ShiftLeft"), "Shift gemerkt")
	m.handle_input(_key(KEY_SHIFT, false))
	check(not m.state.is_key_down("ShiftLeft"), "Shift losgelassen")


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
	var got: Array[Dictionary] = []
	m.pre_handler = func(ev: Dictionary) -> bool:
		if ev["kind"] == "wheel":
			got.append(ev)
			return true
		return false
	check(m.handle_input(_mouse(MOUSE_BUTTON_WHEEL_DOWN, true, Vector2(500, 100))), "Rad verbraucht")
	m.handle_input(_mouse(MOUSE_BUTTON_WHEEL_UP, true, Vector2(500, 100)))
	m.handle_input(_mouse(MOUSE_BUTTON_WHEEL_UP, false, Vector2(500, 100)))
	check_equal(got.size(), 2, "zwei Raddrehungen")
	check_equal(got[0]["deltaY"], 1, "Rad runter")
	check_equal(got[1]["deltaY"], -1, "Rad hoch")
	check_equal(got[0]["x"], 500.0, "Position")


func test_pre_handler_can_claim_clicks() -> void:
	var r := UiTestRig.new()
	var m := _mapper(r)
	var tank := r.world.add_unit("tank", 0, 6.5, 6.5)
	r.selection.set_ids([tank.id])
	m.pre_handler = func(ev: Dictionary) -> bool: return float(ev["x"]) >= Layout.SIDEBAR_X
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
	check(not m.state.is_key_down("ShiftLeft"), "Shift nach Klick ohne Modifikator gelöscht")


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
	check_equal(m.state.type, "touch", "Zeigerart")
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


func test_make_event_defaults() -> void:
	var ev := InputMapper.make_event("pointerup", { "x": 3.0, "button": 2 })
	check_equal(ev["kind"], "pointerup", "kind")
	check_equal(ev["x"], 3.0, "x")
	check_equal(ev["button"], 2, "button")
	check_equal(ev["ctrl"], false, "ctrl")
	check_equal(ev["code"], "", "code")
