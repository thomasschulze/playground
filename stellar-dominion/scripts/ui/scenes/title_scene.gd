class_name TitleScene
extends MenuScene
## Titelbild: Sternenfeld, drehender Planet, Pixel-Logo und Hauptmenü (JS: `TitleScene`). Beim ersten Besuch im Web zeigt es
## vorher eine „Taste drücken“-Sperre, damit der Browser den Ton freigibt (`Services.start_gate`). Die Rückfrage „Neue Kampagne“ ist
## das modale Fenster des `MenuScene`-Templates.

const MENU_W := 168
const MENU_Y := 176
const MENU_ROW := 21

var confirm_reset: bool = false
var ships: Array[Dictionary] = []

var _menu_buttons: Array[UiButton] = []
var _confirm: WidgetGroup
var _logo: Logo
var _planet: PlanetSprite
var _moon: PlanetSprite
var _rng := RandomNumberGenerator.new()

## Wartet der Titel noch auf „Taste drücken“?
var gate: bool:
	get:
		return services.start_gate.is_waiting()


func _init(scene_services: Services, _params: Dictionary = {}) -> void:
	super._init(scene_services, 3, 3.0)
	_logo = Logo.new(scene_services.font)
	_logo.z_index = Z_PLANETS + 1
	_logo.place(22)
	add_child(_logo)
	_planet = add_planet("desert", 240)
	_moon = add_planet("moon", 36)
	_confirm = WidgetGroup.new(scene_services.ports.sounds)
	_build_menu()
	_update_planets()


func _build_menu() -> void:
	var scenes := services.ports.scenes
	var progress := services.ports.progress
	var x := 320 - (MENU_W >> 1)
	var y := MENU_Y
	var items: Array[Array] = [
		["Kampagne fortsetzen", func() -> void: scenes.go_to(SceneNames.GALAXY), progress.has_started()],
		["Neue Kampagne", _new_campaign, true],
		["Missionswahl", func() -> void: scenes.go_to(SceneNames.MISSION_SELECT), true],
		["Optionen", func() -> void: scenes.go_to(SceneNames.OPTIONS, BackParams.to_params(SceneNames.TITLE)), true],
		["Steuerung", func() -> void: scenes.go_to(SceneNames.HELP, BackParams.to_params(SceneNames.TITLE)), true],
		["Credits", func() -> void: scenes.go_to(SceneNames.CREDITS, BackParams.to_params(SceneNames.TITLE)), true],
	]
	for item in items:
		var b := add_button(Rect2i(x, y, MENU_W, 18), String(item[0]), item[1])
		b.set_visible(bool(item[2]))
		if b.is_visible_now():
			y += MENU_ROW
		_menu_buttons.append(b)
	ui.set_focus(ui.first_visible())
	_confirm.add(UiButton.new(Rect2i(236, 196, 80, 18), "Ja", _reset_and_start))
	_confirm.add(UiButton.new(Rect2i(324, 196, 80, 18), "Abbrechen", func() -> void: confirm_reset = false))


func _new_campaign() -> void:
	if services.ports.progress.has_started():
		confirm_reset = true
		return
	_reset_and_start()


func _reset_and_start() -> void:
	services.ports.progress.reset()
	confirm_reset = false
	services.ports.scenes.go_to(SceneNames.GALAXY)


func enter() -> void:
	if not gate:
		services.ports.music.play("menu")


func update(dt: float) -> void:
	super.update(dt)
	if _rng.randf() < dt * 0.12 and ships.size() < 2:
		var left := _rng.randf() < 0.5
		ships.append({ "x": -30.0 if left else 670.0, "y": 40.0 + _rng.randf() * 120.0, "vx": (1.0 if left else -1.0) * (24.0 + _rng.randf() * 18.0) })
	for s in ships:
		s["x"] = float(s["x"]) + float(s["vx"]) * dt
	ships = ships.filter(func(s: Dictionary) -> bool: return float(s["x"]) > -40.0 and float(s["x"]) < 680.0)
	_update_planets()
	_logo.set_time(time)


func _update_planets() -> void:
	var span := PlanetSprite.span_for(240)
	_planet.place_at(Vector2(Layout.SCREEN_W - span * 0.72, Layout.SCREEN_H - span * 0.62), time * 0.05)
	_moon.place_at(Vector2(78, 250), time * 0.12)


func _menu_height() -> int:
	var visible_count := 0
	for b in _menu_buttons:
		if b.is_visible_now():
			visible_count += 1
	return visible_count * MENU_ROW - 3


func _paint_foreground(canvas: CanvasItem) -> void:
	var painter := services.painter
	var font := services.font
	for s in ships:
		var facing := 0 if float(s["vx"]) > 0.0 else 8
		var frame := services.sprites.vehicle("dropship", "blue", facing, int(floorf(time * 10.0)) % 2)
		if frame != null:
			frame.draw(canvas, Vector2(float(s["x"]), float(s["y"])))
	font.draw(canvas, "DIE EROBERUNG DER RANDWELTEN", Vector2(320, 138), UiPainter.shadowed("cyan").with_align(HORIZONTAL_ALIGNMENT_CENTER))
	if gate:
		if int(floorf(time * 1.6)) % 2 == 0:
			font.draw(canvas, "KLICKEN ODER TASTE DRÜCKEN", Vector2(320, 230), UiPainter.shadowed("white").with_align(HORIZONTAL_ALIGNMENT_CENTER).with_scale(2))
	else:
		painter.panel(canvas, Rect2(320 - (MENU_W >> 1) - 8, 168, MENU_W + 16, _menu_height() + 12), UiPainter.PanelStyle.DARK)
		ui.draw(canvas, painter)
	font.draw(canvas, "V1.0  ·  INSPIRIERT VON DUNE II UND COMMAND & CONQUER", Vector2(6, 349), UiPainter.shadowed("grey"))
	if not services.storage_persistent:
		font.draw(canvas, "Speicher nicht verfügbar – Missionscodes notieren!", Vector2(634, 349), UiPainter.shadowed("amberDim").with_align(HORIZONTAL_ALIGNMENT_RIGHT))
	if confirm_reset:
		Frames.dim_screen(canvas, 0.55)
		var r := Frames.draw_window(canvas, painter, Rect2(200, 140, 240, 84), "NEUE KAMPAGNE")
		font.draw(canvas, "Bisherigen Fortschritt verwerfen?", Vector2(320, r.position.y + 4), UiPainter.plain("text").with_align(HORIZONTAL_ALIGNMENT_CENTER))
		_confirm.draw(canvas, painter)


func _modal_group() -> WidgetGroup:
	return _confirm


func _is_modal_open() -> bool:
	return gate or confirm_reset


## „Taste drücken“ gibt den Titel frei; die Rückfrage schließt mit Esc, sonst bedienen sie ihre Knöpfe.
func _handle_modal(ev: UiInputEvent) -> bool:
	if gate:
		if ev.kind == UiInputEvent.Kind.POINTER_DOWN or ev.kind == UiInputEvent.Kind.KEY_DOWN:
			services.start_gate.release()
			services.ports.music.play("menu")
			services.ports.sounds.confirm()
		return true
	if ev.kind == UiInputEvent.Kind.KEY_DOWN and ev.key == KEY_ESCAPE:
		confirm_reset = false
		return true
	return super(ev)
