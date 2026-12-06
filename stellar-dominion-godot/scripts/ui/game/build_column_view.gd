class_name BuildColumnView
extends RefCounted
## Zeichnet eine Bau-Spalte der Seitenleiste (Port von `BuildColumn.draw` aus ui/game/BuildColumn.js): Icon, Kosten,
## Fortschritts-Kuchen, Warteschlange und „BEREIT“ aus dem Bau-Modell der Sim.

var _painter: UiPainter
var _icons: SpriteAtlas
var _pie: PieMask = PieMask.new(BuildColumn.ICON_W - 2, BuildColumn.ICON_H - 2)


func _init(painter: UiPainter, icon_atlas: SpriteAtlas) -> void:
	_painter = painter
	_icons = icon_atlas


## `team_color`: Teamfarbe des Spielers (Icons), `time`: Zeit für das Blinken, `hover`: Option unter dem Zeiger (oder null).
func draw(canvas: CanvasItem, column: BuildColumn, team_color: String, time: float, hover: BuildOption) -> void:
	var font := _painter.font
	for i in column.rect.rows:
		var origin := column.rect.row_origin(i)
		var x := float(origin.x)
		var y := float(origin.y)
		var index := column.offset + i
		if index >= column.options.size():
			_painter.panel(canvas, Rect2(x, y, BuildColumn.ICON_W, BuildColumn.ICON_H), UiPainter.PanelStyle.INSET)
			continue
		var o := column.options[index]
		var frame := _icons.frame("%s/%s" % [o.item, team_color])
		if frame != null:
			frame.draw(canvas, Vector2(x, y))
		var met := o.prerequisites_met
		if not met:
			_draw_locked(canvas, x, y)
		elif o.ready:
			if int(floorf(time * 3.0)) % 2 == 0:
				canvas.draw_rect(Rect2(x + 1, y + 14, BuildColumn.ICON_W - 2, 12), Color(4.0 / 255.0, 6.0 / 255.0, 10.0 / 255.0, 0.55))
				font.draw(canvas, "BEREIT", x + BuildColumn.ICON_W / 2.0, y + 16, UiPainter.color_named("green"), HORIZONTAL_ALIGNMENT_CENTER, Frames.SHADOW)
		elif o.is_queued():
			var busy := o.progress > 0.0
			var poly := _pie.polygon(o.progress if busy else 0.0)
			if poly.size() >= 3:
				canvas.draw_colored_polygon(_offset(poly, Vector2(x + 1, y + 1)), PieMask.COLOR)
			if o.paused:
				font.draw(canvas, "WARTET", x + BuildColumn.ICON_W / 2.0, y + 16, UiPainter.color_named("amber"), HORIZONTAL_ALIGNMENT_CENTER, Frames.SHADOW)
		if o.queued > 1:
			font.draw(canvas, "x%d" % o.queued, x + 3, y + 3, UiPainter.color_named("white"), HORIZONTAL_ALIGNMENT_LEFT, Frames.SHADOW)
		canvas.draw_rect(Rect2(x + BuildColumn.ICON_W - 25, y + BuildColumn.ICON_H - 10, 24, 9), Color(4.0 / 255.0, 6.0 / 255.0, 10.0 / 255.0, 0.7))
		font.draw(canvas, str(o.cost), x + BuildColumn.ICON_W - 2, y + BuildColumn.ICON_H - 9,
				UiPainter.color_named("amber") if met else UiPainter.color_named("grey"), HORIZONTAL_ALIGNMENT_RIGHT)
		if hover != null and hover.item == o.item:
			outline(canvas, x, y, BuildColumn.ICON_W, BuildColumn.ICON_H, UiPainter.color_named("amber") if met else UiPainter.color_named("red"))


## Gesperrt: abgedunkelt mit roter Schraffur.
func _draw_locked(canvas: CanvasItem, x: float, y: float) -> void:
	canvas.draw_rect(Rect2(x + 1, y + 1, BuildColumn.ICON_W - 2, BuildColumn.ICON_H - 2), Color(6.0 / 255.0, 8.0 / 255.0, 12.0 / 255.0, 0.72))
	var hatch := Color(236.0 / 255.0, 74.0 / 255.0, 56.0 / 255.0, 0.35)
	var k := 0
	while k < BuildColumn.ICON_W + BuildColumn.ICON_H:
		for d in range(0, BuildColumn.ICON_H - 2, 2):
			var px := k - d
			if px > 0 and px < BuildColumn.ICON_W - 1:
				canvas.draw_rect(Rect2(x + px, y + 1 + d, 1, 1), hatch)
		k += 6


static func _offset(poly: PackedVector2Array, by: Vector2) -> PackedVector2Array:
	var out := PackedVector2Array()
	for p in poly:
		out.append(p + by)
	return out


## 1-Pixel-Rahmen (innen) um ein Rechteck.
static func outline(canvas: CanvasItem, x: float, y: float, w: float, h: float, color: Color) -> void:
	canvas.draw_rect(Rect2(x, y, w, 1), color)
	canvas.draw_rect(Rect2(x, y + h - 1, w, 1), color)
	canvas.draw_rect(Rect2(x, y, 1, h), color)
	canvas.draw_rect(Rect2(x + w - 1, y, 1, h), color)
