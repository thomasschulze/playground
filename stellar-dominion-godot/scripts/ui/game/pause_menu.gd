class_name PauseMenu
extends RefCounted
## Pausenmenü über dem Spiel mit Unterseiten Optionen, Missionsziele, Steuerung und einer Rückfrage vor Neustart/Aufgeben
## (Port von ui/game/PauseMenu.js). Es verbraucht alle Eingaben, solange es offen ist. Die Wirkungen meldet es als Signale
## (`resume_requested`, `restart_requested`, `abandon_requested`); das Spielmodell reagiert darauf.

## „Fortsetzen“ gewählt (oder Esc im Hauptmenü).
signal resume_requested
## Neustart bestätigt.
signal restart_requested
## Aufgeben bestätigt.
signal abandon_requested

## Wozu die Rückfrage gestellt wird.
enum Confirm { NONE, RESTART, ABANDON }

## Seiten des Menüs.
enum Page { MAIN, OPTIONS, OBJECTIVES, HELP, CONFIRM }

## Ist das Menü offen? (nur lesbar; `open`/`close` ändern es)
var is_open: bool:
	get:
		return _open
var page: Page = Page.MAIN
## Aktion der Rückfrage (Seite `Page.CONFIRM`)
var confirm_action: Confirm = Confirm.NONE

var _open := false
var _painter: UiPainter
var _sounds: UiSounds
var _settings: SettingsPort
## Die Sim-Sicht für die Missionsziele
var _world: SimView
var _pages: Dictionary[Page, WidgetGroup] = {}


func _init(painter: UiPainter, sounds: UiSounds, settings: SettingsPort, world: SimView) -> void:
	_painter = painter
	_sounds = sounds
	_settings = settings
	_world = world
	_pages = {
		Page.MAIN: _main_page(),
		Page.OPTIONS: _options_page(),
		Page.OBJECTIVES: _back_only_page(),
		Page.HELP: _back_only_page(),
		Page.CONFIRM: _confirm_page(),
	}


## Öffnet das Menü auf `start_page` (mit Bestätigungsklang).
func open(start_page: Page = Page.MAIN) -> void:
	_open = true
	page = start_page
	_sounds.confirm()


func close() -> void:
	_open = false


## Widgets der aktuellen Seite (Tests klicken darauf).
func current_widgets() -> WidgetGroup:
	return _pages[page]


func _main_page() -> WidgetGroup:
	var g := WidgetGroup.new(_sounds)
	var items: Array[Array] = [
		["Fortsetzen", func() -> void: resume_requested.emit()],
		["Missionsziele", func() -> void: page = Page.OBJECTIVES],
		["Optionen", func() -> void: page = Page.OPTIONS],
		["Steuerung", func() -> void: page = Page.HELP],
		["Mission neu starten", func() -> void: _ask(Confirm.RESTART)],
		["Aufgeben", func() -> void: _ask(Confirm.ABANDON)],
	]
	for i in items.size():
		g.add(UiButton.new(Rect2i(250, 118 + i * 22, 140, 18), String(items[i][0]), items[i][1]))
	g.set_focus(g.first_visible())
	return g


func _options_page() -> WidgetGroup:
	var g := WidgetGroup.new(_sounds)
	OptionsPanel.add_widgets(g, _settings, Rect2i(190, 96, 260, 0))
	g.add(UiButton.new(Rect2i(270, 268, 100, 18), "Zurück", func() -> void: page = Page.MAIN))
	return g


func _back_only_page() -> WidgetGroup:
	var g := WidgetGroup.new(_sounds)
	g.add(UiButton.new(Rect2i(270, 300, 100, 18), "Zurück", func() -> void: page = Page.MAIN))
	g.set_focus(g.first_visible())
	return g


func _confirm_page() -> WidgetGroup:
	var g := WidgetGroup.new(_sounds)
	g.add(UiButton.new(Rect2i(236, 196, 80, 18), "Ja", _confirmed))
	g.add(UiButton.new(Rect2i(324, 196, 80, 18), "Nein", func() -> void: page = Page.MAIN))
	return g


func _ask(action: Confirm) -> void:
	confirm_action = action
	page = Page.CONFIRM


func _confirmed() -> void:
	if confirm_action == Confirm.RESTART:
		restart_requested.emit()
	else:
		abandon_requested.emit()


func update(dt: float) -> void:
	current_widgets().update(dt)


## Esc: von einer Unterseite zurück, im Hauptmenü weiterspielen.
func escape() -> void:
	if page == Page.MAIN:
		resume_requested.emit()
	else:
		page = Page.MAIN


## Verarbeitet ein Ereignis; verbraucht immer (das Menü ist modal).
func handle(ev: UiInputEvent) -> bool:
	if ev.kind == UiInputEvent.Kind.KEY_DOWN and ev.key == KEY_ESCAPE:
		escape()
		return true
	current_widgets().handle(ev)
	return true


func draw(canvas: CanvasItem) -> void:
	Frames.dim_screen(canvas, 0.6)
	match page:
		Page.MAIN:
			Frames.draw_window(canvas, _painter, Rect2(230, 84, 180, 168), "SPIEL PAUSIERT")
		Page.OPTIONS:
			Frames.draw_window(canvas, _painter, Rect2(176, 64, 288, 230), "OPTIONEN")
		Page.OBJECTIVES:
			_draw_objectives(canvas, Frames.draw_window(canvas, _painter, Rect2(120, 60, 400, 264), "MISSIONSZIELE"))
		Page.HELP:
			HelpContent.draw(canvas, _painter, Frames.draw_window(canvas, _painter, Rect2(60, 30, 520, 296), "STEUERUNG"))
		Page.CONFIRM:
			var r := Frames.draw_window(canvas, _painter, Rect2(200, 140, 240, 84), "NEU STARTEN" if confirm_action == Confirm.RESTART else "AUFGEBEN")
			_painter.font.draw(canvas, "Sind Sie sicher, Kommandant?", Vector2(320, r.position.y + 4), UiPainter.plain("text").with_align(HORIZONTAL_ALIGNMENT_CENTER))
	current_widgets().draw(canvas, _painter)


func _draw_objectives(canvas: CanvasItem, r: Rect2i) -> void:
	var mission := _world.mission
	_painter.font.draw(canvas, mission.title.to_upper(), Vector2(r.position.x, r.position.y), UiPainter.plain("amber"))
	var y := r.position.y + 18
	for o in mission.objectives:
		var done := bool(o["done"])
		canvas.draw_rect(Rect2(r.position.x, y + 1, 6, 6), UiPainter.color_named("green") if done else UiPainter.color_named("amberDim"))
		if done:
			canvas.draw_rect(Rect2(r.position.x + 1, y + 3, 4, 2), Frames.SHADOW)
		y += 11 * _painter.font.draw_wrapped(canvas, String(o["text"]), Vector2(r.position.x + 12, y), r.size.x - 12, UiPainter.plain("green") if done else UiPainter.plain("text")) + 4
