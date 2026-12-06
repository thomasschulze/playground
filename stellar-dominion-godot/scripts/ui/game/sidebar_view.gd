class_name SidebarView
extends RefCounted
## Zeichnet die Seitenleiste (Port von `Sidebar.draw`/`drawTooltip` aus ui/game/Sidebar.js): Credits, Radar mit Pings,
## Energiebalken, Bau-Spalten, Werkzeuge und Fußzeile. Der Zustand liegt im `Sidebar`.

var _painter: UiPainter
var _column_view: BuildColumnView
var _cursors: UiCursors
var _minimap: Minimap


## `minimap`: die Radarkarte der Weltansicht (nur die Darstellung kennt sie; das `Sidebar`-Modell nicht).
func _init(painter: UiPainter, icons: SpriteAtlas, cursors: UiCursors, sidebar: Sidebar, minimap: Minimap) -> void:
	_painter = painter
	_minimap = minimap
	_cursors = cursors
	_column_view = BuildColumnView.new(painter, icons)
	sidebar.repair_button.icon_painter = _cursor_icon(UiCursors.Kind.REPAIR)
	sidebar.sell_button.icon_painter = _cursor_icon(UiCursors.Kind.SELL)
	for pair in sidebar.scroll_buttons:
		(pair[0] as UiButton).icon_painter = _arrow_icon(-1)
		(pair[1] as UiButton).icon_painter = _arrow_icon(1)


func _cursor_icon(kind: StringName) -> Callable:
	return func(canvas: CanvasItem, cx: int, cy: int, _state: UiPainter.ButtonState) -> void:
		_cursors.draw(canvas, kind, Vector2(cx - 1, cy - 1), 0.0)


## Kleiner Pfeil (Chevron) im Knopf; `dir` -1 = hoch, 1 = runter.
func _arrow_icon(dir: int) -> Callable:
	return func(canvas: CanvasItem, cx: int, cy: int, state: UiPainter.ButtonState) -> void:
		var color := UiPainter.color_named("grey") if state == UiPainter.ButtonState.DISABLED else UiPainter.color_named("amber")
		for i in 4:
			var y := cy - 2 + i if dir < 0 else cy + 1 - i
			canvas.draw_rect(Rect2(cx - i, y, i * 2 + 1, 1), color)


func draw(canvas: CanvasItem, sb: Sidebar) -> void:
	var p := sb.world.players[sb.player]
	var font := _painter.font
	_painter.panel(canvas, Layout.SIDEBAR_X, 0, Layout.SIDEBAR_W, Const.SCREEN_H, UiPainter.PanelStyle.PLATE)
	# Credits
	var hd := Layout.HEADER
	_painter.panel(canvas, hd.position.x + 3, hd.position.y + 2, hd.size.x - 6, hd.size.y - 3, UiPainter.PanelStyle.SCREEN)
	font.draw(canvas, "CR", hd.position.x + 8, hd.position.y + 6, UiPainter.color_named("amberDim"))
	var full := p.storage > 0.0 and p.credits >= p.storage - 1.0
	var blink_red := full and int(floorf(sb.time * 2.0)) % 2 == 1
	font.draw(canvas, Frames.format_number(sb.shown_credits), hd.position.x + hd.size.x - 8, hd.position.y + 6,
			UiPainter.color_named("red") if blink_red else UiPainter.color_named("amber"), HORIZONTAL_ALIGNMENT_RIGHT)
	# Radar
	var r := Layout.RADAR
	_painter.panel(canvas, r.position.x - 2, r.position.y - 2, r.size.x + 4, r.size.y + 4, UiPainter.PanelStyle.INSET)
	var radar_on := sb.radar_on()
	_minimap.draw(canvas, Rect2(r), sb.player, Rect2(sb.camera.view_pixels()), radar_on)
	if radar_on:
		_draw_pings(canvas, sb)
	else:
		canvas.draw_rect(Rect2(r.position.x + 18, r.position.y + r.size.y / 2.0 - 8, r.size.x - 36, 15), Color(4.0 / 255.0, 6.0 / 255.0, 10.0 / 255.0, 0.6))
		font.draw(canvas, "RADAR OFFLINE", r.position.x + r.size.x / 2.0, r.position.y + r.size.y / 2.0 - 4,
				UiPainter.color_named("red") if int(floorf(sb.time * 1.5)) % 2 == 1 else UiPainter.color_named("redDim"), HORIZONTAL_ALIGNMENT_CENTER)
	_draw_power(canvas, p, sb.time)
	for col in sb.columns:
		_column_view.draw(canvas, col, p.color, sb.time, sb.hover_option)
	sb.widgets.draw(canvas, _painter)
	# Fußzeile
	_painter.panel(canvas, Layout.SIDEBAR_X + 3, Layout.FOOTER_Y, Layout.SIDEBAR_W - 6, Layout.FOOTER_H - 3, UiPainter.PanelStyle.INSET)
	var deficit := p.power_used > p.power_produced
	font.draw(canvas, "ENERGIE %d/%d" % [int(p.power_used), int(p.power_produced)], Layout.SIDEBAR_X + 8, Layout.FOOTER_Y + 5,
			UiPainter.color_named("red") if deficit else UiPainter.color_named("green"))


func _draw_power(canvas: CanvasItem, p: PlayerState, time: float) -> void:
	var pw := Layout.POWER
	var scale := maxf(100.0, maxf(p.power_produced, p.power_used)) * 1.15
	var deficit := p.power_used > p.power_produced
	var color: Color
	if deficit:
		color = UiPainter.color_named("red") if int(floorf(time * 3.0)) % 2 == 1 else UiPainter.color_named("redDim")
	elif p.power_used > p.power_produced * 0.85:
		color = UiPainter.color_named("yellow")
	else:
		color = UiPainter.color_named("green")
	_painter.vbar(canvas, pw.position.x, pw.position.y, pw.size.x, pw.size.y, p.power_produced / scale, color, p.power_used / scale)


func _draw_pings(canvas: CanvasItem, sb: Sidebar) -> void:
	var l := _minimap.layout_for(Rect2(Layout.RADAR))
	var scale: float = l["scale"]
	for pg in sb.pings:
		var t: float = pg["t"]
		if int(floorf(t * 4.0)) % 2 == 0:
			continue
		var rad := 2 + GfxMath.js_round((Sidebar.PING_TIME - t) * 2.0) % 6
		var x := GfxMath.js_round(float(l["ox"]) + float(pg["x"]) * scale)
		var y := GfxMath.js_round(float(l["oy"]) + float(pg["y"]) * scale)
		BuildColumnView.outline(canvas, x - rad, y - rad, rad * 2 + 1, rad * 2 + 1, Color("#ec4a38"))


## Tooltip über dem Spielfeld, links von der Seitenleiste.
func draw_tooltip(canvas: CanvasItem, sb: Sidebar) -> void:
	var tip := sb.tooltip()
	if tip.is_empty():
		return
	var font := _painter.font
	var w := 176
	var wrapped: Array[Dictionary] = []
	var lines_total := 0
	for e: Dictionary in tip["extra"]:
		var lines := font.wrap_text(String(e["text"]), w - 12)
		wrapped.append({ "lines": lines, "color": e["color"] })
		lines_total += lines.size()
	var h := 8 + 11 + lines_total * 10 + 4
	var x := Layout.SIDEBAR_X - w - 4
	var ty := maxi(4, mini(Const.SCREEN_H - h - 4, int(tip["y"])))
	_painter.panel(canvas, x, ty, w, h, UiPainter.PanelStyle.DARK)
	var yy := ty + 5
	font.draw(canvas, String(tip["title"]), x + 6, yy, UiPainter.color_named("amber"))
	yy += 11
	for e in wrapped:
		for line in e["lines"]:
			font.draw(canvas, String(line), x + 6, yy, UiPainter.color_named(String(e["color"])))
			yy += 10
