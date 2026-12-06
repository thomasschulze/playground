extends TestCase
## Interaktionsmodi (virtuelle Methoden statt Namensvergleiche), Kamera-Scroller, Platzierungsvorschau/Weltansicht-Optionen,
## Tooltip- und Ping-Strukturen, Widget-Darstellungszustand.


func _rig_with_yard() -> UiTestRig:
	var r := UiTestRig.new()
	r.world.add_building("cyard", 0, 4, 4, true)
	return r


func test_mode_virtuals() -> void:
	var ctx := UiTestRig.new().new_context(func(_cmd: Dictionary) -> bool: return true)
	var normal := NormalMode.new(ctx)
	check(normal.is_default() and normal.allows_drag_select() and not normal.on_cancel(), "Normalmodus: Standard, Rahmen erlaubt, nichts abzubrechen")
	check_equal(normal.kind(), InteractionMode.Kind.NORMAL, "Art Normal")
	var attack := AttackMoveMode.new(ctx)
	check(not attack.is_default() and not attack.allows_drag_select(), "Angriffsbewegung: kein Standard, kein Rahmen")
	check_equal(attack.kind(), InteractionMode.Kind.ATTACK_MOVE, "Art Angriffsbewegung")
	var placement := PlacementMode.new(ctx, "power", func() -> bool: return true)
	check_equal(placement.kind(), InteractionMode.Kind.PLACEMENT, "Art Platzierung")
	var sell := SellMode.new(ctx)
	check_equal(sell.kind(), InteractionMode.Kind.SELL, "Art Verkaufen")
	check(sell is StructureToolMode and RepairMode.new(ctx) is StructureToolMode, "Verkaufen und Reparieren teilen die Werkzeug-Basis")
	check_equal(RepairMode.new(ctx).kind(), InteractionMode.Kind.REPAIR, "Art Reparieren")


func test_cancel_returns_to_normal_through_context_signal() -> void:
	var ctx := UiTestRig.new().new_context(func(_cmd: Dictionary) -> bool: return true)
	var requests := [0]
	ctx.normal_requested.connect(func() -> void: requests[0] += 1)
	var attack := AttackMoveMode.new(ctx)
	check(attack.on_cancel(), "Abbruch meldet: Modus verlassen")
	check_equal(requests[0], 1, "Signal normal_requested")
	check(not NormalMode.new(ctx).on_cancel(), "Normalmodus lässt den Abbruch unbehandelt")
	check_equal(requests[0], 1, "kein weiteres Signal")


func test_right_click_cancels_mode_but_clears_selection_in_normal() -> void:
	var r := UiTestRig.new()
	var tank := r.world.add_unit("tank", 0, 4.5, 4.5)
	r.selection.set_ids([tank.id])
	r.hotkey(UiActions.ATTACK_MOVE)
	r.click_at_tile(1.5, 1.5, UiInputEvent.ButtonId.RIGHT)
	check_equal(r.controller.mode_kind(), InteractionMode.Kind.NORMAL, "Rechtsklick verlässt den Modus")
	check_equal(r.selection.size(), 1, "… ohne die Auswahl zu löschen")
	r.click_at_tile(1.5, 1.5, UiInputEvent.ButtonId.RIGHT)
	check_equal(r.selection.size(), 0, "im Normalmodus wählt Rechtsklick ab")


func test_drag_select_only_in_modes_that_allow_it() -> void:
	var r := UiTestRig.new()
	var tank := r.world.add_unit("tank", 0, 3.5, 3.5)
	r.selection.set_ids([tank.id])
	r.hotkey(UiActions.ATTACK_MOVE)
	r.controller.handle(UiInputEvent.pointer(UiInputEvent.Kind.POINTER_DOWN, 10.0, 10.0))
	r.controller.handle(UiInputEvent.pointer(UiInputEvent.Kind.POINTER_MOVE, 200.0, 200.0))
	check(r.controller.drag != null and not r.controller.drag.active, "im Angriffsmodus kein Auswahlrahmen")


func test_toggle_tool_switches_and_toggles_off() -> void:
	var r := UiTestRig.new()
	r.controller.toggle_sell()
	check_equal(r.controller.mode_kind(), InteractionMode.Kind.SELL, "Verkaufen")
	r.controller.toggle_repair()
	check_equal(r.controller.mode_kind(), InteractionMode.Kind.REPAIR, "Wechsel direkt zu Reparieren")
	r.controller.toggle_repair()
	check(r.controller.mode.is_default(), "gleiches Werkzeug nochmal: zurück zum Standardmodus")
	r.controller.toggle_sell()
	r.controller.toggle_sell()
	check(r.controller.mode.is_default(), "Verkaufen zweimal: zurück zum Standardmodus")


func test_select_takes_typed_entities() -> void:
	var r := UiTestRig.new()
	var own := r.world.add_unit("tank", 0, 4.5, 4.5)
	var foe := r.world.add_unit("tank", 1, 8.5, 8.5)
	var picked: Array[Entity] = [foe]
	r.controller.select(picked)
	check_equal(r.selection.id_list(), [foe.id], "fremde Einheit nur zur Ansicht")
	picked = [own, foe]
	r.controller.select(picked)
	check_equal(r.selection.id_list(), [own.id], "eigene Einheiten haben Vorrang")
	r.controller.select([] as Array[Entity])
	check_equal(r.selection.size(), 0, "leere Auswahl leert")


func test_camera_scroller_keys_and_edges() -> void:
	var r := UiTestRig.new()
	r.camera.center_on_tile(32.0, 32.0)
	var scroller := CameraScroller.new(r.camera, r.input, r.settings)
	r.input.set_action_held(UiActions.SCROLL_DOWN, true)
	var y0 := r.camera.y
	scroller.update(0.1, false)
	check(is_equal_approx(r.camera.y - y0, CameraScroller.SPEED * 0.1), "Taste scrollt mit SPEED")
	check_equal(scroller.edge_direction, Vector2i.ZERO, "keine Kantenrichtung")
	check(not scroller.has_edge_cursor(), "kein Scrollzeiger")
	r.input.set_action_held(UiActions.SCROLL_DOWN, false)
	r.input.move_to(Vector2(float(Layout.SCREEN_W - 1), 0.0), InputState.PointerType.MOUSE)
	scroller.update(0.1, false)
	check_equal(scroller.edge_direction, Vector2i(1, -1), "Ecke oben rechts")
	check_equal(scroller.edge_cursor(), UiCursors.Kind.SCROLL_NE, "Zeiger Nordost")
	scroller.update(0.1, true)
	check_equal(scroller.edge_direction, Vector2i.ZERO, "beim Ziehen kein Randscrollen")


func test_every_edge_direction_has_a_cursor() -> void:
	check_equal(CameraScroller.EDGE_CURSORS.size(), 8, "acht Richtungen")
	for d: Vector2i in CameraScroller.EDGE_CURSORS:
		check(d != Vector2i.ZERO and absi(d.x) <= 1 and absi(d.y) <= 1, "gültige Richtung %s" % d)
		check(UiCursors.atlas_key(CameraScroller.EDGE_CURSORS[d]).begins_with("scroll-"), "Scrollzeiger %s" % d)


func test_placement_preview_from_mode() -> void:
	var r := _rig_with_yard()
	r.controller.start_placement("power", func() -> bool: return true)
	r.point_at_tile(9.0, 5.0)
	r.controller.update(0.0)
	var preview := r.controller.placement_overlay()
	check(preview != null, "Vorschau im Platzierungsmodus")
	check_equal(preview.item, "power", "Gebäude")
	check_equal(preview.tile, Vector2i(8, 4), "Kachel")
	check(preview.valid and preview.cells.is_empty(), "gültig, keine Einzelkacheln")
	check_equal(preview.player, 0, "Besitzer")
	r.controller.reset_mode()
	check(r.controller.placement_overlay() == null, "außerhalb des Modus keine Vorschau")


func test_view_options_defaults_and_world_view() -> void:
	var opts := ViewOptions.new()
	check(opts.player == 0 and opts.selection.is_empty() and opts.hover_id == 0 and opts.placement == null and not opts.show_health_all, "Vorgaben")
	var sim := Sim.create_world(MissionDefs.mission_by_id(1), { Sim.OPT_DIFFICULTY: "normal", Sim.OPT_AI_FOR_HUMAN: false })
	var view := WorldView.create(sim, SpriteBank.new(), PixelFont.new())
	opts.placement = PlacementPreview.new("power", Vector2i(5, 5), false)
	opts.placement.cells = [true, false, true, false] as Array[bool]
	opts.selection = { 1: true }
	opts.show_health_all = true
	view.set_view(Rect2(0, 0, 496, 360), opts)
	view.set_view(Rect2(0, 0, 496, 360))
	view.free()
	var p := PlacementPreview.new("power", Vector2i(2, 3), true, 4)
	check(p.item == "power" and p.tile == Vector2i(2, 3) and p.valid and p.player == 4, "PlacementPreview-Felder")


func test_sidebar_tooltip_and_ping_structures() -> void:
	var tip := SidebarTooltip.new(40, "Titel")
	tip.add_line("Zeile", "text")
	tip.add_line("Warnung", "red")
	check(tip.y == 40 and tip.title == "Titel" and tip.lines.size() == 2, "Tooltip")
	check(tip.lines[1].text == "Warnung" and tip.lines[1].color == "red", "Zeile mit Farbname")
	var ping := RadarPing.new(Vector2(3, 4), 4.0)
	check(ping.tile == Vector2(3, 4) and ping.time_left == 4.0, "Ping")


func test_sidebar_pings_expire_and_tooltip_for_widgets() -> void:
	var rig := UiTestRig.new()
	rig.world.add_building("cyard", 0, 4, 4, true)
	var sidebar := Sidebar.new(rig.controller, rig.camera, rig.selection, rig.ports)
	sidebar.ping(Vector2(10.0, 12.0))
	check_equal(sidebar.pings.size(), 1, "ein Ping")
	sidebar.update(Sidebar.PING_TIME + 0.1)
	check(sidebar.pings.is_empty(), "Ping läuft ab")
	check(sidebar.tooltip() == null, "kein Tooltip ohne Hover")
	var opened := [0]
	sidebar.menu_requested.connect(func() -> void: opened[0] += 1)
	sidebar.menu_button.activate()
	check_equal(opened[0], 1, "Menü-Knopf meldet menu_requested")
	sidebar.handle(UiInputEvent.pointer(UiInputEvent.Kind.POINTER_MOVE, sidebar.menu_button.x + 2.0, sidebar.menu_button.y + 2.0))
	var tip := sidebar.tooltip()
	check(tip != null and tip.title == "Spielmenü (Esc)", "Widget-Tooltip als SidebarTooltip")


func test_widget_visual_state() -> void:
	check(not WidgetVisualState.new().is_hot(), "Vorgabe nicht hervorgehoben")
	check(WidgetVisualState.hovered().is_hot() and WidgetVisualState.held().is_hot() and WidgetVisualState.focused().is_hot(), "Hover, Druck, Fokus")
	var b := UiButton.new(Rect2i(0, 0, 10, 10), "x", Callable())
	check_equal(b.visual_state(WidgetVisualState.hovered()), UiPainter.ButtonState.HOVER, "Hover")
	check_equal(b.visual_state(WidgetVisualState.held()), UiPainter.ButtonState.PRESSED, "gedrückt vor Hover")
	b.set_enabled(false)
	check_equal(b.visual_state(WidgetVisualState.held()), UiPainter.ButtonState.DISABLED, "gesperrt gewinnt")
	check_equal(b.rect(), Rect2(0, 0, 10, 10), "Rechteck")


func test_pause_menu_signals() -> void:
	var rig := UiTestRig.new()
	rig.ports.painter = UiPainter.new(PixelFont.new())
	var menu := PauseMenu.new(rig.ports.painter, rig.ports.sounds, rig.ports.settings, rig.api)
	var got: Array[String] = []
	menu.resume_requested.connect(func() -> void: got.append("resume"))
	menu.restart_requested.connect(func() -> void: got.append("restart"))
	menu.abandon_requested.connect(func() -> void: got.append("abandon"))
	menu.open()
	menu.escape()
	check_equal(got, ["resume"], "Esc im Hauptmenü setzt fort")
	menu.open()
	UiHarness.find_button(menu.current_widgets(), "Mission neu starten").activate()
	check_equal(menu.page, PauseMenu.Page.CONFIRM, "Rückfrage")
	check_equal(menu.confirm_action, PauseMenu.Confirm.RESTART, "Neustart")
	UiHarness.find_button(menu.current_widgets(), "Ja").activate()
	check_equal(got, ["resume", "restart"], "Neustart bestätigt")
	menu.open()
	UiHarness.find_button(menu.current_widgets(), "Aufgeben").activate()
	UiHarness.find_button(menu.current_widgets(), "Nein").activate()
	check_equal(menu.page, PauseMenu.Page.MAIN, "Nein führt zurück")
	check_equal(got.size(), 2, "nichts weiter gemeldet")


func test_widget_state_accessors() -> void:
	var b := UiButton.new(Rect2i(0, 0, 10, 10), "x", Callable())
	check(b.is_enabled() and b.is_visible_now(), "Vorgabe: bedienbar und sichtbar")
	b.set_visible(false)
	check(not b.is_visible_now() and b.is_enabled(), "unsichtbar")
	b.set_visible(true)
	b.enabled_when = func() -> bool: return false
	check(not b.is_enabled(), "Bedingung überstimmt den Zustand")
	var group := WidgetGroup.new(UiSounds.new())
	var c := group.add(UiButton.new(Rect2i(0, 0, 10, 10), "c", Callable()))
	group.set_focus(c)
	check(group.focus == c and group.hover == null and group.pressed == null, "Fokus lesbar, Hover und Druck leer")
	group.update(0.5)
	check_equal(group.time, 0.5, "Zeit lesbar")


func test_text_field_without_submit_handler_does_not_crash() -> void:
	var f := UiTextField.new(Rect2i(0, 0, 90, 16), 6, "^[A-Z]$", Callable())
	f.handle_key(UiInputEvent.key_down(KEY_A, "a"))
	check(f.handle_key(UiInputEvent.key_down(KEY_ENTER)), "Enter wird verbraucht")
	f.activate()
	check_equal(f.value, "A", "Wert bleibt")


func test_pause_menu_opens_on_requested_page() -> void:
	var rig := UiTestRig.new()
	rig.ports.painter = UiPainter.new(PixelFont.new())
	var menu := PauseMenu.new(rig.ports.painter, rig.ports.sounds, rig.ports.settings, rig.api)
	menu.open(PauseMenu.Page.HELP)
	check_equal(menu.page, PauseMenu.Page.HELP, "Startseite Steuerung")
	menu.escape()
	check_equal(menu.page, PauseMenu.Page.MAIN, "Esc führt zum Hauptmenü")
	check(menu.is_open, "Menü bleibt offen")


func test_choice_options_and_slider_specs() -> void:
	var value: Array = [false]
	var on_off: Array[ChoiceOption] = [ChoiceOption.new("An", true), ChoiceOption.new("Aus", false)]
	var choice := UiChoice.new(Rect2i(0, 0, 200, 14), "Ansager", on_off, func() -> Variant: return value[0], func(v: Variant) -> void: value[0] = v)
	check_equal(choice.current_index(), 1, "Aus ist der zweite Eintrag")
	choice.adjust(1)
	check_equal(value[0], true, "Weiterblättern setzt den Wert des nächsten Eintrags")
	check_equal(choice.options[choice.current_index()].label, "An", "Beschriftung")
	var spec := SliderSpec.new("Musik", func() -> float: return 0.5, func(_v: float) -> void: pass)
	check(spec.label == "Musik" and spec.getter.call() == 0.5, "SliderSpec hält Beschriftung und Zugriff")
