class_name HudView
extends RefCounted
## Einblendungen im Spielfeld (Port von ui/game/Hud.js und Teilen von GameScene.js): aktuelles Ziel, Missionstimer,
## Ernte-Fortschritt, Auswahlzusammenfassung, Tempo-/Pause-Anzeige, Nachrichtenprotokoll, Auswahlrahmen und Endbanner.

const VIEW_W := Layout.VIEW_W
const VIEW_H := Layout.VIEW_H
const BACKDROP_SHADE := Color(4.0 / 255.0, 6.0 / 255.0, 10.0 / 255.0)

var _painter: UiPainter


func _init(painter: UiPainter) -> void:
	_painter = painter


## Zeichnet alle Einblendungen des laufenden Spiels (Zustand aus dem `GameScreenModel`).
func draw(canvas: CanvasItem, model: GameScreenModel, time: float) -> void:
	var mission := model.world.mission
	_draw_objective(canvas, mission)
	_draw_timer(canvas, mission, time)
	_draw_selection(canvas, model.selection.live_entities())
	if model.paused and not model.pause_menu.is_open:
		_painter.font.draw(canvas, "PAUSE", Vector2(VIEW_W / 2.0, VIEW_H / 2.0 - 20), UiPainter.shadowed("amber").with_align(HORIZONTAL_ALIGNMENT_CENTER).with_scale(3))
	else:
		var speed := float(model.settings.game_speed)
		if not is_equal_approx(speed, 1.0):
			_painter.font.draw(canvas, "TEMPO: %s" % OptionsPanel.speed_label(speed), Vector2(VIEW_W - 6, 6), UiPainter.shadowed("yellow").with_align(HORIZONTAL_ALIGNMENT_RIGHT))
	draw_message_log(canvas, model.message_log, 8, VIEW_H - 8)
	draw_drag_box(canvas, model.controller.drag_rect())
	if model.has_ended():
		_draw_end_banner(canvas, model.ending_status, model.ending_time)


func _draw_objective(canvas: CanvasItem, mission: MissionState) -> void:
	var open_text := ""
	var has_open := false
	for o in mission.objectives:
		if not bool(o["done"]):
			open_text = String(o["text"])
			has_open = true
			break
	var text := open_text if has_open else "Alle Ziele erfüllt."
	var lines := _painter.font.wrap_text(text, 250)
	if lines.size() > 2:
		lines = lines.slice(0, 2)
	var w := 0
	for l in lines:
		w = maxi(w, _painter.font.measure(l))
	var box_h := lines.size() * 10 + 5
	canvas.draw_rect(Rect2(3, 3, w + 34, box_h), Color(BACKDROP_SHADE, 0.6))
	canvas.draw_rect(Rect2(3, 3, 1, box_h), UiPainter.color_named("amber"))
	_painter.font.draw(canvas, "ZIEL", Vector2(7, 6), UiPainter.plain("amberDim"))
	for i in lines.size():
		_painter.font.draw(canvas, lines[i], Vector2(31, 6 + i * 10), UiPainter.shadowed("text") if has_open else UiPainter.shadowed("green"))


func _draw_timer(canvas: CanvasItem, mission: MissionState, time: float) -> void:
	var has_timer := mission.timer >= 0.0
	if has_timer:
		var urgent := mission.timer < 60.0
		var label := "VERBLEIBEND %s" % Frames.format_time(mission.timer)
		var w := _painter.font.measure(label) + 12
		canvas.draw_rect(Rect2(VIEW_W / 2.0 - w / 2.0, 22, w, 13), Color(BACKDROP_SHADE, 0.65))
		var red := urgent and int(floorf(time * 2.0)) % 2 == 1
		_painter.font.draw(canvas, label, Vector2(VIEW_W / 2.0, 25), (UiPainter.plain("red") if red else UiPainter.plain("amber")).with_align(HORIZONTAL_ALIGNMENT_CENTER))
	var p := mission.progress
	if not p.is_empty() and float(p.get("goal", 0.0)) > 0.0:
		var y := 38 if has_timer else 24
		var harvested := float(p["harvested"])
		var goal := float(p["goal"])
		canvas.draw_rect(Rect2(VIEW_W / 2.0 - 70, y, 140, 22), Color(BACKDROP_SHADE, 0.65))
		_painter.font.draw(canvas, "XENIT %s / %s" % [Frames.format_number(harvested), Frames.format_number(goal)], Vector2(VIEW_W / 2.0, y + 2), UiPainter.plain("cyan").with_align(HORIZONTAL_ALIGNMENT_CENTER))
		_painter.bar(canvas, Rect2(VIEW_W / 2.0 - 64, y + 13, 128, 6), harvested / goal, UiPainter.color_named("cyan"))


func _draw_selection(canvas: CanvasItem, list: Array[Entity]) -> void:
	if list.is_empty():
		return
	var counts: Dictionary = {}
	var hp := 0.0
	var max_hp := 0.0
	for e in list:
		counts[e.type] = int(counts.get(e.type, 0)) + 1
		hp += e.hp
		max_hp += e.max_hp
	var parts: Array[String] = []
	for type: String in counts:
		var n: int = counts[type]
		var def: Dictionary = UnitDefs.UNITS.get(type, BuildingDefs.BUILDINGS.get(type, { "name": type }))
		parts.append("%dx %s" % [n, def["name"]] if n > 1 else String(def["name"]))
	var text := ", ".join(parts.slice(0, 3))
	if parts.size() > 3:
		text += " …"
	var ratio := hp / maxf(1.0, max_hp)
	var w := maxi(90, _painter.font.measure(text) + 10)
	var x := VIEW_W - w - 4
	var y := VIEW_H - 22
	canvas.draw_rect(Rect2(x, y, w, 18), Color(BACKDROP_SHADE, 0.62))
	_painter.font.draw(canvas, text, Vector2(x + 5, y + 2), UiPainter.plain("text"))
	var color := UiPainter.color_named("green") if ratio > 0.6 else (UiPainter.color_named("yellow") if ratio > 0.3 else UiPainter.color_named("red"))
	_painter.bar(canvas, Rect2(x + 5, y + 12, w - 10, 4), ratio, color, 0)


## Nachrichtenprotokoll von unten nach oben ab `bottom`.
func draw_message_log(canvas: CanvasItem, messages: MessageLog, x: float, bottom: float) -> void:
	var y := bottom
	for i in range(messages.messages.size() - 1, -1, -1):
		var m := messages.messages[i]
		var style := MessageLog.style_of(m.kind)
		var lines := m.lines
		var h := lines.size() * 10 + 3
		y -= h
		var alpha := m.alpha()
		var w := 0
		for l in lines:
			w = maxi(w, _painter.font.measure(l))
		var color: Color = style["color"]
		canvas.draw_rect(Rect2(x - 3, y - 2, w + 6, h), Color(BACKDROP_SHADE, 0.62 * alpha))
		canvas.draw_rect(Rect2(x - 3, y - 2, 1, h), Color(color, alpha))
		for k in lines.size():
			_painter.font.draw(canvas, lines[k], Vector2(x, y + k * 10), TextStyle.shadowed(Color(color, alpha), Color(Frames.SHADOW, alpha)))
		y -= 2


## Auswahlrahmen beim Ziehen (Bildschirmpixel; leeres Rechteck = nichts).
func draw_drag_box(canvas: CanvasItem, rect: Rect2i) -> void:
	if rect.size == Vector2i.ZERO and rect.position == Vector2i.ZERO:
		return
	var x := float(rect.position.x)
	var y := float(rect.position.y)
	var w := float(rect.size.x)
	var h := float(rect.size.y)
	canvas.draw_rect(Rect2(x, y, w, h), Color(110.0 / 255.0, 226.0 / 255.0, 106.0 / 255.0, 0.08))
	var green := UiPainter.color_named("green")
	canvas.draw_rect(Rect2(x, y, w, 1), green)
	canvas.draw_rect(Rect2(x, y + h, w + 1, 1), green)
	canvas.draw_rect(Rect2(x, y, 1, h), green)
	canvas.draw_rect(Rect2(x + w, y, 1, h), green)


func _draw_end_banner(canvas: CanvasItem, status: StringName, t: float) -> void:
	var won := status == Protocol.MissionStatus.WON
	var k := minf(1.0, t / 0.6)
	canvas.draw_rect(Rect2(0, 0, VIEW_W, VIEW_H), Color(4.0 / 255.0, 5.0 / 255.0, 8.0 / 255.0, 0.35 * k))
	var h := roundf(46.0 * k)
	var color := UiPainter.color_named("amber") if won else UiPainter.color_named("red")
	canvas.draw_rect(Rect2(0, VIEW_H / 2.0 - h / 2.0, VIEW_W, h), Color(BACKDROP_SHADE, 0.85))
	canvas.draw_rect(Rect2(0, VIEW_H / 2.0 - h / 2.0, VIEW_W, 1), color)
	canvas.draw_rect(Rect2(0, VIEW_H / 2.0 + h / 2.0, VIEW_W, 1), color)
	if k >= 1.0:
		_painter.font.draw(canvas, "MISSION ERFÜLLT" if won else "MISSION GESCHEITERT", Vector2(VIEW_W / 2.0, VIEW_H / 2.0 - 13), TextStyle.shadowed(color).with_align(HORIZONTAL_ALIGNMENT_CENTER).with_scale(3))
