extends TestCase
## Port von test/gameController.test.js (Hotkeys, Gruppen, Rahmenauswahl) plus Tests für Modi, Scrollen und Klicks.


func test_key_s_issues_stop_for_selected_own_units() -> void:
	var r := UiTestRig.new()
	var tank := r.world.add_unit("tank", 0, 4.5, 4.5)
	var enemy := r.world.add_unit("tank", 1, 8.5, 8.5)
	r.selection.set_ids([tank.id])
	check(r.hotkey(UiActions.STOP), "S verbraucht")
	check_equal(r.issued, [{ "type": Protocol.Command.STOP, "ids": [tank.id] }], "Stopp-Befehl")
	check_equal(r.audio.sounds, ["ack_move"], "Ton")
	r.selection.set_ids([enemy.id])
	r.hotkey(UiActions.STOP)
	check_equal(r.issued.size(), 1, "fremde Auswahl: nichts zu stoppen")


func test_key_d_deploys_mcv_when_sim_allows() -> void:
	var r := UiTestRig.new()
	var mcv := r.world.add_unit("mcv", 0, 20.5, 20.5)
	r.selection.set_ids([mcv.id])
	check(r.hotkey(UiActions.DEPLOY), "D verbraucht")
	check_equal(r.issued, [{ "type": Protocol.Command.DEPLOY, "id": mcv.id }], "Entfalten")
	check_equal(r.audio.sounds, ["ack_move"], "Ton")

	var r2 := UiTestRig.new()
	var mcv2 := r2.world.add_unit("mcv", 0, 20.5, 20.5)
	r2.api.deployable = false
	r2.selection.set_ids([mcv2.id])
	r2.hotkey(UiActions.DEPLOY)
	check_equal(r2.issued.size(), 0, "nicht entfaltbar: kein Befehl")
	check_equal(r2.audio.sounds, ["error"], "Fehlerton")


func test_key_a_enters_attack_move_and_escape_leaves() -> void:
	var r := UiTestRig.new()
	var tank := r.world.add_unit("tank", 0, 4.5, 4.5)
	r.hotkey(UiActions.ATTACK_MOVE)
	check_equal(r.controller.mode_kind(), InteractionMode.Kind.NORMAL, "ohne Auswahl bleibt es normal")
	r.selection.set_ids([tank.id])
	r.hotkey(UiActions.ATTACK_MOVE)
	check_equal(r.controller.mode_kind(), InteractionMode.Kind.ATTACK_MOVE, "Angriffsbewegung")
	check(r.hotkey(UiActions.MENU), "Esc verbraucht im Modus")
	check_equal(r.controller.mode_kind(), InteractionMode.Kind.NORMAL, "zurück")
	check(not r.hotkey(UiActions.MENU), "Esc im Normalmodus nicht verbraucht (Szene öffnet das Menü)")


func test_attack_move_click_issues_command_and_returns_to_normal() -> void:
	var r := UiTestRig.new()
	var tank := r.world.add_unit("tank", 0, 4.5, 4.5)
	r.selection.set_ids([tank.id])
	r.hotkey(UiActions.ATTACK_MOVE)
	r.click_at_tile(10.5, 10.5)
	check_equal(r.issued.size(), 1, "ein Befehl")
	check_equal(r.issued[0]["type"], Protocol.Command.ATTACK_MOVE, "attackMove")
	check_equal(r.controller.mode_kind(), InteractionMode.Kind.NORMAL, "Modus beendet")
	check_equal(r.audio.sounds, ["ack_attack"], "Ton")


func test_control_groups_home_and_alert() -> void:
	var r := UiTestRig.new()
	var a := r.world.add_unit("tank", 0, 30.5, 30.5)
	var b := r.world.add_unit("infantry", 0, 32.5, 30.5)
	r.selection.set_ids([a.id, b.id])
	r.group(1, true)
	check_equal(r.audio.sounds, ["confirm"], "Gruppe gespeichert")
	r.selection.clear()
	r.group(1)
	var ids := r.selection.id_list()
	ids.sort()
	check_equal(ids, [a.id, b.id], "Gruppe gewählt")
	var before := r.camera.x
	r.group(1) # Doppeltipp zentriert auf die Gruppe
	check(r.camera.x != before, "Doppeltipp zentriert")
	var base := r.world.base_center(0)
	r.hotkey(UiActions.HOME_BASE)
	var v := r.camera.view_tiles()
	check(absf(v.position.x + v.size.x / 2.0 - base.x) < 1.5 or r.camera.x == 0.0, "H zentriert auf die Basis")
	check(absf(v.position.y + v.size.y / 2.0 - base.y) < 1.5 or r.camera.y == 0.0, "H zentriert auf die Basis (y)")
	r.hotkey(UiActions.HOME_BASE)
	r.controller.note_alert(50, 50)
	r.hotkey(UiActions.LAST_ALERT)
	v = r.camera.view_tiles()
	check(absf(v.position.x + v.size.x / 2.0 - 50.0) < 1.5, "Leertaste springt zum letzten Alarm")
	# Shift+Ziffer speichert ebenfalls
	r.selection.set_ids([a.id])
	r.group(2, false, true)
	r.selection.clear()
	r.group(2)
	check_equal(r.selection.id_list(), [a.id], "Shift+Ziffer")


func test_group_drops_dead_units() -> void:
	var r := UiTestRig.new()
	var a := r.world.add_unit("tank", 0, 30.5, 30.5)
	var b := r.world.add_unit("tank", 0, 32.5, 30.5)
	r.selection.set_ids([a.id, b.id])
	r.selection.assign_group(3)
	r.world.destroy(b)
	r.selection.clear()
	check_equal(r.selection.recall_group(3).size(), 1, "nur die lebende Einheit")
	check_equal(r.selection.id_list(), [a.id], "Auswahl")


func test_box_selection_skips_scripted_units() -> void:
	var r := UiTestRig.new()
	var tank := r.world.add_unit("tank", 0, 2.5, 2.5)
	var ship := r.world.add_unit("dropship", 0, 3.5, 2.5)
	var beast := r.world.add_unit("beast", 0, 4.5, 2.5)
	r.controller.handle(UiInputEvent.pointer(UiInputEvent.Kind.POINTER_DOWN, 10.0, 10.0))
	r.controller.handle(UiInputEvent.pointer(UiInputEvent.Kind.POINTER_MOVE, 200.0, 200.0))
	check(r.controller.drag_rect().size.x > 0, "Rahmen aktiv")
	check_equal(r.controller.cursor(), UiCursors.Kind.SELECT, "Auswahlzeiger beim Ziehen")
	r.controller.handle(UiInputEvent.pointer(UiInputEvent.Kind.POINTER_UP, 200.0, 200.0))
	check_equal(r.selection.id_list(), [tank.id], "nur der Panzer")
	check(ship != null and beast != null, "Testeinheiten vorhanden")
	check(r.controller.drag_rect().size == Vector2i.ZERO, "Rahmen beendet")


func test_box_selection_prefers_combat_units() -> void:
	var r := UiTestRig.new()
	var tank := r.world.add_unit("tank", 0, 2.5, 2.5)
	var harv := r.world.add_unit("harvester", 0, 3.5, 2.5)
	r.controller.handle(UiInputEvent.pointer(UiInputEvent.Kind.POINTER_DOWN, 10.0, 10.0))
	r.controller.handle(UiInputEvent.pointer(UiInputEvent.Kind.POINTER_MOVE, 200.0, 200.0))
	r.controller.handle(UiInputEvent.pointer(UiInputEvent.Kind.POINTER_UP, 200.0, 200.0))
	check_equal(r.selection.id_list(), [tank.id], "Kampfeinheiten bevorzugt")
	r.selection.clear()
	r.world.destroy(tank)
	r.controller.handle(UiInputEvent.pointer(UiInputEvent.Kind.POINTER_DOWN, 10.0, 10.0))
	r.controller.handle(UiInputEvent.pointer(UiInputEvent.Kind.POINTER_MOVE, 200.0, 200.0))
	r.controller.handle(UiInputEvent.pointer(UiInputEvent.Kind.POINTER_UP, 200.0, 200.0))
	check_equal(r.selection.id_list(), [harv.id], "sonst Ernter")


func test_left_click_selects_then_moves() -> void:
	var r := UiTestRig.new()
	var tank := r.world.add_unit("tank", 0, 6.5, 6.5)
	r.click_at_tile(6.5, 6.5)
	check_equal(r.selection.id_list(), [tank.id], "Klick auf Einheit wählt sie")
	check_equal(r.audio.sounds, ["select"], "Auswahlton")
	r.click_at_tile(12.5, 9.5)
	check_equal(r.issued.size(), 1, "Bodenklick bewegt")
	check_equal(r.issued[0]["type"], Protocol.Command.MOVE, "move")
	check_equal(r.issued[0]["ids"], [tank.id], "Einheiten")
	check_equal(r.audio.sounds, ["select", "ack_move"], "Bewegungston")


func test_right_click_deselects_and_cancels_mode() -> void:
	var r := UiTestRig.new()
	var tank := r.world.add_unit("tank", 0, 6.5, 6.5)
	r.selection.set_ids([tank.id])
	r.hotkey(UiActions.ATTACK_MOVE)
	r.click_at_tile(1.5, 1.5, UiInputEvent.ButtonId.RIGHT)
	check_equal(r.controller.mode_kind(), InteractionMode.Kind.NORMAL, "Rechtsklick bricht Modus ab")
	check_equal(r.selection.size(), 1, "Auswahl bleibt")
	r.click_at_tile(1.5, 1.5, UiInputEvent.ButtonId.RIGHT)
	check_equal(r.selection.size(), 0, "zweiter Rechtsklick wählt ab")


func test_shift_click_toggles() -> void:
	var r := UiTestRig.new()
	var a := r.world.add_unit("tank", 0, 6.5, 6.5)
	var b := r.world.add_unit("tank", 0, 9.5, 6.5)
	r.selection.set_ids([a.id])
	r.input.set_shift(true)
	r.click_at_tile(9.5, 6.5)
	var ids := r.selection.id_list()
	ids.sort()
	check_equal(ids, [a.id, b.id], "Shift-Klick fügt hinzu")
	r.click_at_tile(9.5, 6.5)
	check_equal(r.selection.id_list(), [a.id], "Shift-Klick entfernt")
	check(r.issued.is_empty(), "keine Befehle")


func test_double_click_selects_all_of_type_in_view() -> void:
	var r := UiTestRig.new()
	var a := r.world.add_unit("tank", 0, 6.5, 6.5)
	var b := r.world.add_unit("tank", 0, 12.5, 8.5)
	var c := r.world.add_unit("infantry", 0, 9.5, 8.5)
	var far := r.world.add_unit("tank", 0, 60.5, 60.5)
	var p := r.camera.tile_to_screen(6.5, 6.5)
	r.point_at_tile(6.5, 6.5)
	r.controller.update(0.0)
	check(r.controller.handle(UiInputEvent.pointer(UiInputEvent.Kind.DOUBLE_CLICK, p.x, p.y)), "verbraucht")
	var ids := r.selection.id_list()
	ids.sort()
	check_equal(ids, [a.id, b.id], "alle Panzer im Bild")
	check(not ids.has(c.id) and not ids.has(far.id), "weder Infanterie noch ferne Panzer")


func test_arrow_keys_and_edge_scroll() -> void:
	var r := UiTestRig.new()
	r.camera.center_on_tile(32.0, 32.0)
	var x0 := r.camera.x
	r.input.set_action_held(UiActions.SCROLL_RIGHT, true)
	r.controller.update(0.1)
	check(is_equal_approx(r.camera.x - x0, CameraScroller.SPEED * 0.1), "Pfeil rechts scrollt")
	r.input.set_action_held(UiActions.SCROLL_RIGHT, false)
	# Kantenscrollen: nur mit Maus im Fenster am Rand
	r.input.move_to(Vector2(0.0, 100.0), InputState.PointerType.MOUSE)
	var x1 := r.camera.x
	r.controller.update(0.1)
	check(r.camera.x < x1, "Kantenscrollen links")
	check_equal(r.controller.cursor(), UiCursors.Kind.SCROLL_W, "Scrollzeiger")
	r.settings.edge_scroll = false
	x1 = r.camera.x
	r.controller.update(0.1)
	check_equal(r.camera.x, x1, "Kantenscrollen abschaltbar")
	r.settings.edge_scroll = true
	r.input.move_to(Vector2(0.0, 100.0), InputState.PointerType.TOUCH)
	r.controller.update(0.1)
	check_equal(r.camera.x, x1, "bei Touch kein Kantenscrollen")


func test_camera_clamps_and_pan() -> void:
	var r := UiTestRig.new()
	r.controller.handle(UiInputEvent.pan(0.0, 0.0, Vector2(500.0, 500.0)))
	check_equal(r.camera.x, 0.0, "geklemmt links")
	check_equal(r.camera.y, 0.0, "geklemmt oben")
	r.controller.handle(UiInputEvent.pan(0.0, 0.0, Vector2(-99999.0, -99999.0)))
	check_equal(r.camera.x, 64.0 * 24.0 - Layout.VIEW_W, "geklemmt rechts")
	check_equal(r.camera.y, 64.0 * 24.0 - Layout.VIEW_H, "geklemmt unten")


func test_placement_mode() -> void:
	var r := UiTestRig.new()
	r.world.add_building("cyard", 0, 4, 4, true)
	var ready := [true]
	r.controller.start_placement("power", func() -> bool: return ready[0])
	check_equal(r.controller.mode_kind(), InteractionMode.Kind.PLACEMENT, "Platzierungsmodus")
	r.point_at_tile(9.0, 5.0)
	r.controller.update(0.0)
	var overlay := r.controller.placement_overlay()
	check_equal(overlay.tile.x, 8, "Fußabdruck x")
	check_equal(overlay.tile.y, 4, "Fußabdruck y")
	check_equal(overlay.valid, true, "gültig")
	check_equal(r.controller.cursor(), UiCursors.Kind.PLACE, "Zeiger")
	r.click_at_tile(9.0, 5.0)
	check_equal(r.issued, [{ "type": Protocol.Command.PLACE, "item": "power", "tx": 8, "ty": 4 }], "Platzieren")
	check_equal(r.controller.mode_kind(), InteractionMode.Kind.NORMAL, "danach wieder normal")
	# ungültig: Überlappung mit dem Bauhof
	r.controller.start_placement("power", func() -> bool: return ready[0])
	r.click_at_tile(5.5, 5.5)
	check_equal(r.issued.size(), 1, "kein zweiter Befehl")
	check(r.audio.sounds.has("error") and r.audio.sounds.has("voice:cannot_place"), "Fehlerton und Ansage")
	check_equal(r.controller.cursor(), UiCursors.Kind.NOPE, "ungültiger Zeiger")
	# nicht mehr fertig: Modus verfällt
	ready[0] = false
	r.controller.update(0.0)
	check_equal(r.controller.mode_kind(), InteractionMode.Kind.NORMAL, "abgelaufen")


func test_structure_tools() -> void:
	var r := UiTestRig.new()
	var b := r.world.add_building("power", 0, 8, 8, true)
	r.controller.toggle_tool(InteractionMode.Kind.REPAIR)
	check_equal(r.controller.mode_kind(), InteractionMode.Kind.REPAIR, "Reparaturmodus")
	r.point_at_tile(9.0, 9.0)
	r.controller.update(0.0)
	check_equal(r.controller.cursor(), UiCursors.Kind.NOPE, "unbeschädigt: nope")
	b.hp = b.max_hp / 2.0
	r.controller.update(0.0)
	check_equal(r.controller.cursor(), UiCursors.Kind.REPAIR, "beschädigt")
	r.click_at_tile(9.0, 9.0)
	check_equal(r.issued, [{ "type": Protocol.Command.SET_REPAIR, "id": b.id, "enabled": true }], "Reparatur an")
	r.controller.toggle_tool(InteractionMode.Kind.REPAIR)
	check_equal(r.controller.mode_kind(), InteractionMode.Kind.NORMAL, "Umschalten beendet das Werkzeug")
	r.controller.toggle_tool(InteractionMode.Kind.SELL)
	r.click_at_tile(9.0, 9.0)
	check_equal(r.issued[1], { "type": Protocol.Command.SELL, "id": b.id }, "Verkaufen")


func test_attack_enemy_by_click() -> void:
	var r := UiTestRig.new()
	var tank := r.world.add_unit("tank", 0, 6.5, 6.5)
	var enemy := r.world.add_unit("tank", 1, 10.5, 6.5)
	r.world.players[0].fog.visible.fill(1)
	r.selection.set_ids([tank.id])
	r.click_at_tile(10.5, 6.5)
	check_equal(r.issued, [{ "type": Protocol.Command.ATTACK, "ids": [tank.id], "targetId": enemy.id }], "Angriff")
	check_equal(r.audio.sounds, ["ack_attack"], "Angriffston")
	check_equal(r.controller.hover_id(), enemy.id, "Hover-Id")


func test_hidden_enemy_is_not_a_target() -> void:
	var r := UiTestRig.new()
	var tank := r.world.add_unit("tank", 0, 6.5, 6.5)
	var enemy := r.world.add_unit("tank", 1, 10.5, 6.5)
	r.world.players[0].fog.visible.fill(0)
	r.selection.set_ids([tank.id])
	r.click_at_tile(10.5, 6.5)
	check_equal(r.controller.hover_id(), 0, "unsichtbarer Feind nicht erfasst")
	check_equal(r.issued[0]["type"], Protocol.Command.MOVE, "stattdessen Bewegen")
	r.world.players[0].fog.visible.fill(1)
	r.controller.update(0.0)
	check_equal(r.controller.hover_id(), enemy.id, "sichtbar: erfasst")


func test_selecting_foreign_entity_inspects_only() -> void:
	var r := UiTestRig.new()
	var enemy := r.world.add_unit("tank", 1, 10.5, 6.5)
	r.world.players[0].fog.visible.fill(1)
	r.click_at_tile(10.5, 6.5)
	check_equal(r.selection.id_list(), [enemy.id], "Feind zur Ansicht gewählt")
	check_equal(r.selection.own_units().size(), 0, "aber nicht befehlbar")
	check_equal(r.audio.sounds, ["click"], "Klickton")
