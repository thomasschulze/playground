class_name DebriefScene
extends MenuScene
## Nachbesprechung nach einer Mission (Sieg oder Niederlage) mit Statistik und Bewertung (JS: `DebriefScene`).
## Parameter: `DebriefParams`.

const COUNT_UP_TIME := 1.6

var result: DebriefParams
var mission: Dictionary
var is_final: bool

var _planet: PlanetSprite


func _init(scene_services: Services, params: Dictionary) -> void:
	var parsed := DebriefParams.from_dict(params)
	var won := parsed.won
	super._init(scene_services, 41 if won else 43, 2.0)
	result = parsed
	mission = services.mission(parsed.mission_id)
	var last: Dictionary = services.missions[services.missions.size() - 1]
	is_final = won and int(mission["id"]) == int(last["id"])
	_planet = add_planet(String(mission["biome"]), 110, PlanetOptions.with_seed(int(mission["id"]) * 13))
	_planet.place_at(Vector2(54, 70), 0.0)
	var scenes := services.ports.scenes
	if won:
		add_button(Rect2i(482, 330, 150, 22), "Epilog" if is_final else "Zur Galaxiekarte",
				func() -> void: scenes.go_to(SceneNames.ENDING if is_final else SceneNames.GALAXY))
	else:
		var id := int(mission["id"])
		add_button(Rect2i(482, 330, 150, 22), "Erneut versuchen", func() -> void: scenes.go_to(SceneNames.BRIEFING, MissionParams.to_params(id)))
		add_button(Rect2i(8, 334, 120, 18), "Galaxiekarte", func() -> void: scenes.go_to(SceneNames.GALAXY))
	ui.set_focus(ui.widgets[0])


func enter() -> void:
	services.ports.music.play("victory" if result.won else "defeat")


func update(dt: float) -> void:
	super.update(dt)
	_planet.place_at(Vector2(54, 70), time * 0.06)


func _paint_foreground(canvas: CanvasItem) -> void:
	var painter := services.painter
	var font := services.font
	var won := result.won
	var stats := result.stats
	var rating := result.rating
	font.draw(canvas, "SIEG" if won else "NIEDERLAGE", Vector2(320, 18), (UiPainter.shadowed("amber") if won else UiPainter.shadowed("red")).with_align(HORIZONTAL_ALIGNMENT_CENTER).with_scale(3))
	font.draw(canvas, "%s  ·  %s" % [String(mission["planet"]).to_upper(), mission["title"]], Vector2(320, 50), UiPainter.plain("cyan").with_align(HORIZONTAL_ALIGNMENT_CENTER))
	if won:
		font.draw(canvas, "%s gehört nun der Allianz." % mission["planet"], Vector2(112, 200), TextStyle.plain(AlliancePalette.label).with_align(HORIZONTAL_ALIGNMENT_CENTER))
	else:
		font.draw(canvas, "Ihre Streitkräfte wurden vernichtet.", Vector2(112, 200), UiPainter.plain("red").with_align(HORIZONTAL_ALIGNMENT_CENTER))
	var r := Frames.draw_window(canvas, painter, Rect2(232, 70, 380, 236), "EINSATZBERICHT")
	var k := minf(1.0, time / COUNT_UP_TIME)
	var rows: Array[Array] = [
		["Einsatzdauer", Frames.format_time(result.time)],
		["Einheiten produziert", int(stats["unitsBuilt"])],
		["Einheiten verloren", int(stats["unitsLost"])],
		["Feindeinheiten vernichtet", int(stats["unitsKilled"])],
		["Gebäude errichtet", int(stats["buildingsBuilt"])],
		["Gebäude verloren", int(stats["buildingsLost"])],
		["Feindgebäude zerstört", int(stats["buildingsKilled"])],
		["Xenit geerntet", "%s CR" % Frames.format_number(float(stats["harvested"]) * k)],
	]
	for i in rows.size():
		var y := r.position.y + 4 + i * 16
		font.draw(canvas, String(rows[i][0]), Vector2(r.position.x + 4, y), UiPainter.plain("text"))
		var value: Variant = rows[i][1]
		var shown := str(GfxMath.js_round(float(value) * k)) if typeof(value) == TYPE_INT else String(value)
		font.draw(canvas, shown, Vector2(r.position.x + r.size.x - 4, y), UiPainter.plain("amber").with_align(HORIZONTAL_ALIGNMENT_RIGHT))
		canvas.draw_rect(Rect2(r.position.x, y + 12, r.size.x, 1), Color("#1b2129"))
	var ry := r.position.y + 4 + rows.size() * 16 + 10
	font.draw(canvas, "BEWERTUNG", Vector2(r.position.x + 4, ry + 4), UiPainter.plain("grey"))
	for i in 3:
		_draw_star(canvas, r.position.x + 90 + i * 22, ry, i < rating and time > COUNT_UP_TIME + i * 0.3)
	font.draw(canvas, MissionRating.rank_title(rating).to_upper(), Vector2(r.position.x + r.size.x - 4, ry + 4), (UiPainter.plain("green") if won else UiPainter.plain("red")).with_align(HORIZONTAL_ALIGNMENT_RIGHT))
	if won and not is_final:
		var next := services.mission(int(mission["id"]) + 1)
		if not next.is_empty():
			font.draw(canvas, "Nächstes Ziel: %s  ·  Code %s" % [next["planet"], services.ports.progress.code_for(int(next["id"]))], Vector2(320, 316), UiPainter.plain("cyanDim").with_align(HORIZONTAL_ALIGNMENT_CENTER))
	ui.draw(canvas, painter)


## Pixelstern (14 × 11).
func _draw_star(canvas: CanvasItem, x: float, y: float, lit: bool) -> void:
	var color := Color("#f2dc4a") if lit else Color("#2c313b")
	var edge := Color("#968018") if lit else Color("#161920")
	var rows: Array[Array] = [[6, 2], [6, 2], [5, 4], [0, 14], [1, 12], [2, 10], [3, 8], [2, 10], [1, 12], [1, 4], [0, 3]]
	for i in rows.size():
		if i == 9:
			canvas.draw_rect(Rect2(x + 1, y + i, 4, 1), color)
			canvas.draw_rect(Rect2(x + 9, y + i, 4, 1), color)
		elif i == 10:
			canvas.draw_rect(Rect2(x, y + i, 3, 1), color)
			canvas.draw_rect(Rect2(x + 11, y + i, 3, 1), color)
		else:
			canvas.draw_rect(Rect2(x + rows[i][0], y + i, rows[i][1], 1), edge if i == 3 else color)


func on_unhandled_event(ev: UiInputEvent) -> bool:
	if ev.kind == UiInputEvent.Kind.POINTER_DOWN and time < COUNT_UP_TIME:
		time = COUNT_UP_TIME + 1.0
		return true
	return false
