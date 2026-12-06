class_name PauseMenu
extends RefCounted
## Pausenmenü über dem Spiel mit Unterseiten Optionen, Missionsziele, Steuerung und einer Rückfrage vor Neustart/Aufgeben
## (Port von ui/game/PauseMenu.js). Es verbraucht alle Eingaben, solange es offen ist.

const PAGE_MAIN := &"main"
const PAGE_OPTIONS := &"options"
const PAGE_OBJECTIVES := &"objectives"
const PAGE_HELP := &"help"
const PAGE_CONFIRM := &"confirm"

var is_open: bool = false
var page: StringName = PAGE_MAIN
## Aktion der Rückfrage: `&"restart"` oder `&"abandon"`
var confirm_action: StringName = &""

var _painter: UiPainter
var _sounds: UiSounds
var _settings: SettingsPort
## `() -> MissionState`
var _mission: Callable
## Aktionen `resume`, `restart`, `abandon`: `() -> void`
var _on_resume: Callable
var _on_restart: Callable
var _on_abandon: Callable
var _pages: Dictionary = {}


func _init(painter: UiPainter, sounds: UiSounds, settings: SettingsPort, mission: Callable,
		resume: Callable, restart: Callable, abandon: Callable) -> void:
	_painter = painter
	_sounds = sounds
	_settings = settings
	_mission = mission
	_on_resume = resume
	_on_restart = restart
	_on_abandon = abandon
	_pages = {
		PAGE_MAIN: _main_page(),
		PAGE_OPTIONS: _options_page(),
		PAGE_OBJECTIVES: _back_only_page(),
		PAGE_HELP: _back_only_page(),
		PAGE_CONFIRM: _confirm_page(),
	}


func show_menu(start_page: StringName = PAGE_MAIN) -> void:
	is_open = true
	page = start_page
	_sounds.confirm()


func hide_menu() -> void:
	is_open = false


## Widgets der aktuellen Seite (Tests klicken darauf).
func current_widgets() -> WidgetGroup:
	return _pages[page]


func _main_page() -> WidgetGroup:
	var g := WidgetGroup.new(_sounds)
	var items: Array[Array] = [
		["Fortsetzen", func() -> void: _on_resume.call()],
		["Missionsziele", func() -> void: page = PAGE_OBJECTIVES],
		["Optionen", func() -> void: page = PAGE_OPTIONS],
		["Steuerung", func() -> void: page = PAGE_HELP],
		["Mission neu starten", func() -> void: _ask(&"restart")],
		["Aufgeben", func() -> void: _ask(&"abandon")],
	]
	for i in items.size():
		g.add(UiButton.new(Rect2i(250, 118 + i * 22, 140, 18), String(items[i][0]), items[i][1]))
	g.focus = g.first_visible()
	return g


func _options_page() -> WidgetGroup:
	var g := WidgetGroup.new(_sounds)
	OptionsPanel.add_widgets(g, _settings, Rect2i(190, 96, 260, 0))
	g.add(UiButton.new(Rect2i(270, 268, 100, 18), "Zurück", func() -> void: page = PAGE_MAIN))
	return g


func _back_only_page() -> WidgetGroup:
	var g := WidgetGroup.new(_sounds)
	g.add(UiButton.new(Rect2i(270, 300, 100, 18), "Zurück", func() -> void: page = PAGE_MAIN))
	g.focus = g.first_visible()
	return g


func _confirm_page() -> WidgetGroup:
	var g := WidgetGroup.new(_sounds)
	g.add(UiButton.new(Rect2i(236, 196, 80, 18), "Ja", _confirmed))
	g.add(UiButton.new(Rect2i(324, 196, 80, 18), "Nein", func() -> void: page = PAGE_MAIN))
	return g


func _ask(action: StringName) -> void:
	confirm_action = action
	page = PAGE_CONFIRM


func _confirmed() -> void:
	if confirm_action == &"restart":
		_on_restart.call()
	else:
		_on_abandon.call()


func update(dt: float) -> void:
	current_widgets().update(dt)


## Esc: von einer Unterseite zurück, im Hauptmenü weiterspielen.
func escape() -> void:
	if page == PAGE_MAIN:
		_on_resume.call()
	else:
		page = PAGE_MAIN


## Verarbeitet ein Ereignis; verbraucht immer (das Menü ist modal).
func handle(ev: Dictionary) -> bool:
	if String(ev.get("kind", "")) == "keydown" and String(ev.get("code", "")) == "Escape":
		escape()
		return true
	current_widgets().handle(ev)
	return true


func draw(canvas: CanvasItem) -> void:
	Frames.dim_screen(canvas, 0.6)
	match page:
		PAGE_MAIN:
			Frames.draw_window(canvas, _painter, 230, 84, 180, 168, "SPIEL PAUSIERT")
		PAGE_OPTIONS:
			Frames.draw_window(canvas, _painter, 176, 64, 288, 230, "OPTIONEN")
		PAGE_OBJECTIVES:
			_draw_objectives(canvas, Frames.draw_window(canvas, _painter, 120, 60, 400, 264, "MISSIONSZIELE"))
		PAGE_HELP:
			HelpContent.draw(canvas, _painter, Frames.draw_window(canvas, _painter, 60, 30, 520, 296, "STEUERUNG"))
		PAGE_CONFIRM:
			var r := Frames.draw_window(canvas, _painter, 200, 140, 240, 84, "NEU STARTEN" if confirm_action == &"restart" else "AUFGEBEN")
			_painter.font.draw(canvas, "Sind Sie sicher, Kommandant?", 320, r.position.y + 4, UiPainter.color_named("text"), HORIZONTAL_ALIGNMENT_CENTER)
	current_widgets().draw(canvas, _painter)


func _draw_objectives(canvas: CanvasItem, r: Rect2i) -> void:
	var mission: MissionState = _mission.call()
	_painter.font.draw(canvas, mission.title.to_upper(), r.position.x, r.position.y, UiPainter.color_named("amber"))
	var y := r.position.y + 18
	for o in mission.objectives:
		var done := bool(o["done"])
		canvas.draw_rect(Rect2(r.position.x, y + 1, 6, 6), UiPainter.color_named("green") if done else UiPainter.color_named("amberDim"))
		if done:
			canvas.draw_rect(Rect2(r.position.x + 1, y + 3, 4, 2), Frames.SHADOW)
		y += 11 * _painter.font.draw_wrapped(canvas, String(o["text"]), r.position.x + 12, y, r.size.x - 12,
				UiPainter.color_named("green") if done else UiPainter.color_named("text")) + 4
