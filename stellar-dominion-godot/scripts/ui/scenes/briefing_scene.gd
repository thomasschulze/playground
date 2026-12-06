class_name BriefingScene
extends MenuScene
## Einsatzbesprechung: Planetenporträt auf einem Rasterschirm, Lauftext, Ziele und Missionscode (JS: `BriefingScene`).
## „Landung starten“ führt zur Landeszene. Parameter: `MissionParams`.

const TEXT_X := 228
const TEXT_W := 396
const CHARS_PER_SECOND := 55.0

var mission: Dictionary
var lines: Array[String] = []
var total_chars: int = 0
var revealed: float = 0.0
var launch_button: UiButton

var _type_clock: float = 0.0
var _planet: PlanetSprite


func _init(scene_services: Services, params: Dictionary) -> void:
	super._init(scene_services, 21, 2.0, 50)
	var id := MissionParams.from_dict(params).mission_id
	mission = services.mission(id)
	_planet = add_planet(String(mission["biome"]), 150, PlanetOptions.with_seed(id * 13))
	_layout_text()
	add_button(Rect2i(8, 336, 96, 18), "Zurück", func() -> void: services.ports.scenes.go_to(SceneNames.GALAXY))
	escape_target = SceneNames.GALAXY
	launch_button = add_button(Rect2i(492, 332, 140, 22), "Landung starten", func() -> void:
		services.ports.sounds.confirm()
		services.ports.scenes.go_to(SceneNames.LANDING, MissionParams.to_params(id)))
	ui.set_focus(launch_button)
	_update_planet()


func _layout_text() -> void:
	for para: String in mission["briefing"]:
		lines.append_array(services.font.wrap_text(para, TEXT_W))
		lines.append("")
	for l in lines:
		total_chars += l.length()


func enter() -> void:
	services.ports.music.play("briefing")


func update(dt: float) -> void:
	super.update(dt)
	_update_planet()
	if revealed < total_chars:
		var before := floori(revealed)
		revealed = minf(total_chars, revealed + dt * CHARS_PER_SECOND)
		_type_clock -= dt
		if floori(revealed) > before and _type_clock <= 0.0:
			services.ports.sounds.typing()
			_type_clock = 0.07


func _update_planet() -> void:
	var span := PlanetSprite.span_for(150)
	_planet.place_at(Vector2(GfxMath.js_round(111 - span / 2.0), GfxMath.js_round(122 - span / 2.0)), time * 0.08)


func _paint_background(canvas: CanvasItem) -> void:
	var painter := services.painter
	painter.panel(canvas, Rect2(0, 0, Layout.SCREEN_W, 22), UiPainter.PanelStyle.DARK)
	painter.font.draw(canvas, "EINSATZBESPRECHUNG  ·  MISSION %d VON %d" % [int(mission["id"]), services.missions.size()], Vector2(8, 7), UiPainter.shadowed("amber"))
	painter.panel(canvas, Rect2(8, 28, 206, 296), UiPainter.PanelStyle.PLATE)
	painter.panel(canvas, Rect2(14, 34, 194, 176), UiPainter.PanelStyle.SCREEN)
	painter.panel(canvas, Rect2(220, 28, 412, 206), UiPainter.PanelStyle.PLATE)
	painter.panel(canvas, Rect2(224, 32, 404, 198), UiPainter.PanelStyle.SCREEN)
	painter.panel(canvas, Rect2(220, 238, 412, 86), UiPainter.PanelStyle.PLATE)


func _paint_foreground(canvas: CanvasItem) -> void:
	var painter := services.painter
	var font := services.font
	var m := mission
	var difficulty := services.ports.settings.difficulty
	var diff_label := difficulty
	for d: Dictionary in OptionDefs.DIFFICULTIES:
		if d["key"] == difficulty:
			diff_label = String(d["label"])
	font.draw(canvas, "SCHWIERIGKEIT: %s" % diff_label.to_upper(), Vector2(632, 7), UiPainter.plain("grey").with_align(HORIZONTAL_ALIGNMENT_RIGHT))
	# Rasterschirm über dem Planeten
	for y in range(35, 209, 2):
		canvas.draw_rect(Rect2(15, y, 192, 1), Color(8.0 / 255.0, 24.0 / 255.0, 30.0 / 255.0, 0.35))
	var scan := 35 + floori(fposmod(time * 40.0, 174.0))
	canvas.draw_rect(Rect2(15, scan, 192, 2), Color(95.0 / 255.0, 214.0 / 255.0, 234.0 / 255.0, 0.12))
	Frames.draw_corner_brackets(canvas, 18, 38, 186, 168, UiPainter.color_named("cyanDim"), 7)
	font.draw(canvas, String(m["planet"]).to_upper(), Vector2(111, 218), UiPainter.shadowed("amber").with_align(HORIZONTAL_ALIGNMENT_CENTER).with_scale(2))
	font.draw(canvas, String(BiomeDefs.BIOMES[m["biome"]]["name"]), Vector2(111, 242), UiPainter.plain("cyan").with_align(HORIZONTAL_ALIGNMENT_CENTER))
	var enemy_names: Array[String] = []
	for e: Dictionary in m["enemies"]:
		enemy_names.append(String(FactionDefs.FACTIONS.get(e["faction"], { "short": e["faction"] })["short"]))
	font.draw(canvas, "Gegner: %s" % " + ".join(enemy_names), Vector2(111, 256), UiPainter.plain("text").with_align(HORIZONTAL_ALIGNMENT_CENTER))
	font.draw(canvas, "Karte: %d x %d" % [int(m["mapSize"]), int(m["mapSize"])], Vector2(111, 270), UiPainter.plain("grey").with_align(HORIZONTAL_ALIGNMENT_CENTER))
	painter.panel(canvas, Rect2(20, 288, 182, 28), UiPainter.PanelStyle.INSET)
	font.draw(canvas, "MISSIONSCODE", Vector2(111, 292), UiPainter.plain("grey").with_align(HORIZONTAL_ALIGNMENT_CENTER))
	font.draw(canvas, services.ports.progress.code_for(int(m["id"])), Vector2(111, 303), UiPainter.plain("cyan").with_align(HORIZONTAL_ALIGNMENT_CENTER))
	# Lauftext
	font.draw(canvas, String(m["title"]).to_upper(), Vector2(TEXT_X, 38), UiPainter.shadowed("amber").with_scale(2))
	var left := floori(revealed)
	var y := 62
	for line in lines:
		if left <= 0:
			break
		var shown := line.substr(0, left)
		left -= line.length()
		font.draw(canvas, shown, Vector2(TEXT_X, y), TextStyle.plain(Color("#bfe8ee")))
		if left <= 0 and int(floorf(time * 3.0)) % 2 == 0:
			canvas.draw_rect(Rect2(TEXT_X + font.measure(shown) + 2, y, 4, 8), UiPainter.color_named("cyan"))
		y += 11
	# Ziele
	painter.caption(canvas, Vector2(228, 245), 396, "MISSIONSZIELE")
	var oy := 260
	var survive := false
	for o: Dictionary in m["objectives"]:
		canvas.draw_rect(Rect2(230, oy + 2, 4, 4), UiPainter.color_named("amber"))
		oy += 11 * font.draw_wrapped(canvas, String(o["text"]), Vector2(240, oy), 384, UiPainter.plain("text"))
		survive = survive or o["type"] == "survive"
	if survive:
		font.draw(canvas, "Halten Sie bis zum Eintreffen der Flotte durch.", Vector2(240, oy + 2), UiPainter.plain("grey"))
	ui.draw(canvas, painter)


func on_unhandled_event(ev: UiInputEvent) -> bool:
	if ev.kind == UiInputEvent.Kind.POINTER_DOWN and revealed < total_chars:
		revealed = total_chars
		return true
	if ev.kind == UiInputEvent.Kind.KEY_DOWN:
		revealed = maxf(revealed, total_chars)
		return true
	return false
