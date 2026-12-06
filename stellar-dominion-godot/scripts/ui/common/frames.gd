class_name Frames
extends RefCounted
## Gemeinsame Zeichenhilfen der Menüs (Port von ui/common/frames.js): Fenster mit Kopfleiste, Abdunklung, Überschriften,
## Zahlenformate, Pixelkreise, gestrichelte Linien und Eckmarken.

const SHADOW := Color("#05070a")


## Dunkle, durchscheinende Abdunklung des ganzen Bildschirms (für Dialoge).
static func dim_screen(canvas: CanvasItem, alpha: float = 0.6) -> void:
	canvas.draw_rect(Rect2(0, 0, Layout.SCREEN_W, Layout.SCREEN_H), Color(4.0 / 255.0, 5.0 / 255.0, 8.0 / 255.0, alpha))


## Fenster mit Plattenrahmen und Kopfleiste; liefert das innere Inhaltsrechteck.
static func draw_window(canvas: CanvasItem, painter: UiPainter, x: float, y: float, w: float, h: float, title: String) -> Rect2i:
	painter.panel(canvas, Rect2(x, y, w, h), UiPainter.PanelStyle.PLATE)
	painter.panel(canvas, Rect2(x + 4, y + 4, w - 8, 16), UiPainter.PanelStyle.HEADER)
	painter.font.draw(canvas, title, x + w / 2.0, y + 8, UiPainter.color_named("amber"), HORIZONTAL_ALIGNMENT_CENTER, SHADOW)
	painter.panel(canvas, Rect2(x + 4, y + 22, w - 8, h - 26), UiPainter.PanelStyle.INSET)
	return Rect2i(int(x) + 10, int(y) + 28, int(w) - 20, int(h) - 36)


## Kurze zentrierte Überschrift in Bernstein mit Linie darunter.
static func draw_heading(canvas: CanvasItem, painter: UiPainter, text: String, cx: float, y: float, text_scale: int = 2) -> void:
	painter.font.draw(canvas, text, cx, y, UiPainter.color_named("amber"), HORIZONTAL_ALIGNMENT_CENTER, SHADOW, text_scale)
	var w := painter.font.measure(text, text_scale)
	canvas.draw_rect(Rect2(roundf(cx - w / 2.0), y + 9 * text_scale + 2, w, 1), UiPainter.color_named("amberDark"))


## Sekunden als `m:ss` oder `h:mm:ss`.
static func format_time(seconds: float) -> String:
	var s := maxi(0, floori(seconds))
	var h := floori(s / 3600.0)
	var m := floori((s % 3600) / 60.0)
	var r := s % 60
	var mm := "%02d" % m if h > 0 else str(m)
	return (str(h) + ":" if h > 0 else "") + mm + ":" + "%02d" % r


## Tausendertrennzeichen im deutschen Stil (12.400).
static func format_number(n: float) -> String:
	var digits := str(absi(GfxMath.js_round(n)))
	var out := ""
	for i in digits.length():
		if i > 0 and (digits.length() - i) % 3 == 0:
			out += "."
		out += digits[i]
	return ("-" if n < 0.0 and out != "0" else "") + out


## 1-Pixel-Kreis (Mittelpunktverfahren).
static func draw_pixel_circle(canvas: CanvasItem, cx: float, cy: float, radius: float, color: Color) -> void:
	var px := GfxMath.js_round(cx)
	var py := GfxMath.js_round(cy)
	var x := GfxMath.js_round(radius)
	var y := 0
	var err := 1 - x
	while x >= y:
		for d: Vector2i in [Vector2i(x, y), Vector2i(y, x), Vector2i(-y, x), Vector2i(-x, y), Vector2i(-x, -y), Vector2i(-y, -x), Vector2i(y, -x), Vector2i(x, -y)]:
			canvas.draw_rect(Rect2(px + d.x, py + d.y, 1, 1), color)
		y += 1
		if err < 0:
			err += 2 * y + 1
		else:
			x -= 1
			err += 2 * (y - x) + 1


## Gestrichelte Pixellinie; `offset` lässt das Muster wandern.
static func draw_dashed_line(canvas: CanvasItem, x0: float, y0: float, x1: float, y1: float, color: Color,
		dash: int = 3, gap: int = 3, offset: float = 0.0) -> void:
	var length := Vector2(x1 - x0, y1 - y0).length()
	var steps := maxi(1, GfxMath.js_round(length))
	var period := dash + gap
	var shift := floori(offset)
	for i in steps + 1:
		if posmod(i + shift, period) >= dash:
			continue
		var t := float(i) / steps
		canvas.draw_rect(Rect2(GfxMath.js_round(x0 + (x1 - x0) * t), GfxMath.js_round(y0 + (y1 - y0) * t), 1, 1), color)


## Eckmarken um ein Rechteck (Auswahl- und Zielmarkierung).
static func draw_corner_brackets(canvas: CanvasItem, px: float, py: float, pw: float, ph: float, color: Color, length: int = 5) -> void:
	var x := roundf(px)
	var y := roundf(py)
	var w := roundf(pw)
	var h := roundf(ph)
	var l := float(length)
	canvas.draw_rect(Rect2(x, y, l, 1), color)
	canvas.draw_rect(Rect2(x, y, 1, l), color)
	canvas.draw_rect(Rect2(x + w - l, y, l, 1), color)
	canvas.draw_rect(Rect2(x + w - 1, y, 1, l), color)
	canvas.draw_rect(Rect2(x, y + h - 1, l, 1), color)
	canvas.draw_rect(Rect2(x, y + h - l, 1, l), color)
	canvas.draw_rect(Rect2(x + w - l, y + h - 1, l, 1), color)
	canvas.draw_rect(Rect2(x + w - 1, y + h - l, 1, l), color)
