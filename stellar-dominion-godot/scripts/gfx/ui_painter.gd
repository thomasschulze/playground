class_name UiPainter
extends RefCounted
## Sci-Fi-Militär-UI-Primitive (Port von gfx/ui.js): Platten, Bildschirme, Knöpfe, LED-Balken. Zustandslos – zeichnet sofort auf
## ein `CanvasItem`. Cursor sind gebacken (`assets/sprites/cursors`) und werden über `UiCursors` gezeichnet.

static var _c: Dictionary = {}

var font: PixelFont


func _init(pixel_font: PixelFont) -> void:
	font = pixel_font
	if _c.is_empty():
		for k: String in GfxPalette.UI:
			_c[k] = Color(String(GfxPalette.UI[k]))


## Farbe aus der UI-Palette (`"amber"`, `"cyan"`, …).
static func col(name: String) -> Color:
	if _c.is_empty():
		for k: String in GfxPalette.UI:
			_c[k] = Color(String(GfxPalette.UI[k]))
	return _c[name]


static func _r(canvas: CanvasItem, x: float, y: float, w: float, h: float, color: Color) -> void:
	canvas.draw_rect(Rect2(x, y, w, h), color)


## style: "plate" | "inset" | "screen" | "header" | "dark"
func panel(canvas: CanvasItem, px: float, py: float, pw: float, ph: float, style: String = "plate") -> void:
	var x := roundf(px)
	var y := roundf(py)
	var w := roundf(pw)
	var h := roundf(ph)
	if style == "screen" or style == "inset":
		_r(canvas, x, y, w, h, col("edgeDark"))
		_r(canvas, x + 1, y + 1, w - 2, h - 2, col("screen") if style == "screen" else col("plateDark"))
		if style == "screen":
			var yy := y + 2
			while yy < y + h - 1:
				_r(canvas, x + 1, yy, w - 2, 1, col("screenLine"))
				yy += 2
		_r(canvas, x + 1, y + h - 1, w - 1, 1, col("plateLight"))
		_r(canvas, x + w - 1, y + 1, 1, h - 1, col("plateLight"))
		return
	var fill := col("plateMid") if style == "header" else (col("plateDark") if style == "dark" else col("plate"))
	_r(canvas, x, y, w, h, col("edgeDark"))
	_r(canvas, x + 1, y + 1, w - 2, h - 2, fill)
	var brushed := Color(1, 1, 1, 0.025)
	var by := y + 3
	while by < y + h - 2:
		_r(canvas, x + 2, by, w - 4, 1, brushed)
		by += 3
	_r(canvas, x + 1, y + 1, w - 2, 1, col("edgeLight"))
	_r(canvas, x + 1, y + 1, 1, h - 2, col("edgeLight"))
	var shade := Color("#12161c")
	_r(canvas, x + 1, y + h - 2, w - 2, 1, shade)
	_r(canvas, x + w - 2, y + 1, 1, h - 2, shade)
	if w >= 16 and h >= 12:
		for p: Vector2 in [Vector2(x + 3, y + 3), Vector2(x + w - 5, y + 3), Vector2(x + 3, y + h - 5), Vector2(x + w - 5, y + h - 5)]:
			_r(canvas, p.x, p.y, 2, 2, col("edgeDark"))
			_r(canvas, p.x, p.y, 1, 1, col("edgeLight"))


## state: "normal" | "hover" | "pressed" | "disabled" | "active"; `color` überschreibt die Textfarbe, `scale` die Schriftgröße.
func button(canvas: CanvasItem, bx: float, by: float, w: float, h: float, label: String, state: String = "normal",
		color: Variant = null, scale: int = 1) -> void:
	var x := roundf(bx)
	var y := roundf(by)
	var pressed := state == "pressed" or state == "active"
	_r(canvas, x, y, w, h, col("edgeDark"))
	var fill := col("plateMid")
	match state:
		"hover": fill = col("plateLight")
		"active": fill = Color("#3a3020")
		"disabled": fill = col("plateDark")
	_r(canvas, x + 1, y + 1, w - 2, h - 2, fill)
	var hi := Color("#0e1116") if pressed else col("edgeLight")
	var lo := col("edgeLight") if pressed else Color("#12161c")
	_r(canvas, x + 1, y + 1, w - 2, 1, hi)
	_r(canvas, x + 1, y + 1, 1, h - 2, hi)
	_r(canvas, x + 1, y + h - 2, w - 2, 1, lo)
	_r(canvas, x + w - 2, y + 1, 1, h - 2, lo)
	if state == "active":
		_r(canvas, x + 2, y + h - 3, w - 4, 1, col("amber"))
	if label != "":
		var text_color: Color
		if color != null:
			text_color = color as Color
		elif state == "disabled":
			text_color = col("grey")
		elif state == "hover" or state == "active":
			text_color = col("white")
		else:
			text_color = col("amber")
		var off := 1.0 if pressed else 0.0
		var ty := y + floorf((h - 7.0) / 2.0) + off
		font.draw(canvas, label, x + floorf(w / 2.0) + off, ty, text_color, "center", Color("#05070a"), scale)


## Segmentierter LED-Balken, `ratio` 0..1. `segment` = 0 schaltet die Segmentierung ab.
func bar(canvas: CanvasItem, x: float, y: float, w: float, h: float, ratio: float, color: Color = Color("#6ee26a"),
		segment: int = 3) -> void:
	_r(canvas, x, y, w, h, col("edgeDark"))
	_r(canvas, x + 1, y + 1, w - 2, h - 2, Color("#0b0f12"))
	var inner := w - 2.0
	var fill := GfxMath.js_round(inner * clampf(ratio, 0.0, 1.0))
	_r(canvas, x + 1, y + 1, fill, h - 2, color)
	_r(canvas, x + 1, y + 1, fill, 1, Color(1, 1, 1, 0.3))
	if segment > 0:
		var i := segment
		while i < int(inner):
			_r(canvas, x + 1 + i, y + 1, 1, h - 2, Color(0, 0, 0, 0.55))
			i += segment + 1


## Senkrechter LED-Balken (z. B. Energieanzeige); `marker` (0..1) zeichnet eine weiße Marke, `-1` = keine.
func vbar(canvas: CanvasItem, x: float, y: float, w: float, h: float, ratio: float, color: Color = Color("#6ee26a"),
		marker: float = -1.0) -> void:
	_r(canvas, x, y, w, h, col("edgeDark"))
	_r(canvas, x + 1, y + 1, w - 2, h - 2, Color("#0b0f12"))
	var inner := h - 2.0
	var fill := GfxMath.js_round(inner * clampf(ratio, 0.0, 1.0))
	_r(canvas, x + 1, y + 1 + inner - fill, w - 2, fill, color)
	var i := 2
	while i < int(inner):
		_r(canvas, x + 1, y + 1 + i, w - 2, 1, Color(0, 0, 0, 0.5))
		i += 3
	if marker >= 0.0:
		var my := y + 1 + inner - GfxMath.js_round(inner * clampf(marker, 0.0, 1.0))
		_r(canvas, x - 1, my, w + 2, 1, col("white"))


## Kleine bernsteinfarbene Überschrift mit Trennlinie (Panel-Kopf).
func caption(canvas: CanvasItem, x: float, y: float, w: float, text: String) -> void:
	font.draw(canvas, text, x, y, col("amber"), "left", Color("#05070a"))
	var tw := font.measure(text) + 3
	_r(canvas, x + tw, y + 4, maxf(0.0, w - tw), 1, col("amberDark"))
