class_name UiPainter
extends RefCounted
## Sci-Fi-Militär-UI-Primitive (Port von gfx/ui.js): Platten, Bildschirme, Knöpfe, LED-Balken, dazu die Spielfeld-Zeichen
## (Auswahlklammern, Lebensbalken). Zeichnet sofort auf ein `CanvasItem` und hat keinen Zeichenzustand; gehalten wird nur der
## Pixel-Font und ein unveränderlicher, einmalig aufgebauter Cache der UI-Palette (`_palette_cache`).
## Cursor sind gebacken (`assets/sprites/cursors`) und werden über `UiCursors` gezeichnet.

## Plattenart von `panel`.
enum PanelStyle { PLATE, INSET, SCREEN, HEADER, DARK }
## Zustand eines Knopfes für `button`.
enum ButtonState { NORMAL, HOVER, PRESSED, DISABLED, ACTIVE }

## Als `text_color` von `button`: „Textfarbe aus dem Zustand ableiten“.
const STATE_TEXT_COLOR := Color.TRANSPARENT

## Auffällige Ersatzfarbe für einen unbekannten Farbnamen (sichtbarer Fehler statt stiller Standardfarbe).
const UNKNOWN_COLOR := Color.MAGENTA

static var _palette_cache: Dictionary = {}
static var _unknown_colors := WarnOnce.new()
static var _plain_styles: Dictionary = {}
static var _shadowed_styles: Dictionary = {}

var font: PixelFont


func _init(pixel_font: PixelFont) -> void:
	font = pixel_font


## Farbe aus der UI-Palette (`"amber"`, `"cyan"`, …; Schlüssel siehe `GfxPalette.UI`). Ein unbekannter Name meldet einmal je Name
## `push_error` und liefert `UNKNOWN_COLOR` (Magenta).
static func color_named(color_name: String) -> Color:
	if _palette_cache.is_empty():
		for k: String in GfxPalette.UI:
			_palette_cache[k] = Color(String(GfxPalette.UI[k]))
	if not _palette_cache.has(color_name):
		_unknown_colors.error(color_name, "UiPainter.color_named: unbekannte Farbe '%s'" % color_name)
		return UNKNOWN_COLOR
	return _palette_cache[color_name]


## Gemeinsamer, unveränderlicher Textstil „linksbündig, ohne Schatten“ in einer Palettenfarbe (je Name einmal gebaut; für
## Zeichnungen, die jedes Bild denselben Stil brauchen). Abwandlungen per `with_align`/`with_scale` legen jeweils eine Kopie an.
static func plain(color_name: String) -> TextStyle:
	var style: TextStyle = _plain_styles.get(color_name)
	if style == null:
		style = TextStyle.plain(color_named(color_name))
		_plain_styles[color_name] = style
	return style


## Wie `plain`, aber mit dem Oberflächenschatten (`TextStyle.UI_SHADOW`).
static func shadowed(color_name: String) -> TextStyle:
	var style: TextStyle = _shadowed_styles.get(color_name)
	if style == null:
		style = TextStyle.shadowed(color_named(color_name))
		_shadowed_styles[color_name] = style
	return style


static func _r(canvas: CanvasItem, x: float, y: float, w: float, h: float, color: Color) -> void:
	canvas.draw_rect(Rect2(x, y, w, h), color)


## Platte, Bildschirm oder Einlass im Rechteck `area` (Bildschirmpixel, auf ganze Pixel gerundet).
func panel(canvas: CanvasItem, area: Rect2, style: PanelStyle = PanelStyle.PLATE) -> void:
	var x := roundf(area.position.x)
	var y := roundf(area.position.y)
	var w := roundf(area.size.x)
	var h := roundf(area.size.y)
	if style == PanelStyle.SCREEN or style == PanelStyle.INSET:
		_r(canvas, x, y, w, h, color_named("edgeDark"))
		_r(canvas, x + 1, y + 1, w - 2, h - 2, color_named("screen") if style == PanelStyle.SCREEN else color_named("plateDark"))
		if style == PanelStyle.SCREEN:
			var yy := y + 2
			while yy < y + h - 1:
				_r(canvas, x + 1, yy, w - 2, 1, color_named("screenLine"))
				yy += 2
		_r(canvas, x + 1, y + h - 1, w - 1, 1, color_named("plateLight"))
		_r(canvas, x + w - 1, y + 1, 1, h - 1, color_named("plateLight"))
		return
	var fill := color_named("plateMid") if style == PanelStyle.HEADER else (color_named("plateDark") if style == PanelStyle.DARK else color_named("plate"))
	_r(canvas, x, y, w, h, color_named("edgeDark"))
	_r(canvas, x + 1, y + 1, w - 2, h - 2, fill)
	var brushed := Color(1, 1, 1, 0.025)
	var by := y + 3
	while by < y + h - 2:
		_r(canvas, x + 2, by, w - 4, 1, brushed)
		by += 3
	_r(canvas, x + 1, y + 1, w - 2, 1, color_named("edgeLight"))
	_r(canvas, x + 1, y + 1, 1, h - 2, color_named("edgeLight"))
	var shade := Color("#12161c")
	_r(canvas, x + 1, y + h - 2, w - 2, 1, shade)
	_r(canvas, x + w - 2, y + 1, 1, h - 2, shade)
	if w >= 16 and h >= 12:
		for p: Vector2 in [Vector2(x + 3, y + 3), Vector2(x + w - 5, y + 3), Vector2(x + 3, y + h - 5), Vector2(x + w - 5, y + h - 5)]:
			_r(canvas, p.x, p.y, 2, 2, color_named("edgeDark"))
			_r(canvas, p.x, p.y, 1, 1, color_named("edgeLight"))


## Knopf im Rechteck `area`. `text_color` überschreibt die Textfarbe (`STATE_TEXT_COLOR` = nach Zustand), `scale` die Schriftgröße.
func button(canvas: CanvasItem, area: Rect2, label: String, state: ButtonState = ButtonState.NORMAL,
		text_color: Color = STATE_TEXT_COLOR, scale: int = 1) -> void:
	var x := roundf(area.position.x)
	var y := roundf(area.position.y)
	var w := area.size.x
	var h := area.size.y
	var pressed := state == ButtonState.PRESSED or state == ButtonState.ACTIVE
	_r(canvas, x, y, w, h, color_named("edgeDark"))
	var fill := color_named("plateMid")
	match state:
		ButtonState.HOVER: fill = color_named("plateLight")
		ButtonState.ACTIVE: fill = Color("#3a3020")
		ButtonState.DISABLED: fill = color_named("plateDark")
	_r(canvas, x + 1, y + 1, w - 2, h - 2, fill)
	var hi := Color("#0e1116") if pressed else color_named("edgeLight")
	var lo := color_named("edgeLight") if pressed else Color("#12161c")
	_r(canvas, x + 1, y + 1, w - 2, 1, hi)
	_r(canvas, x + 1, y + 1, 1, h - 2, hi)
	_r(canvas, x + 1, y + h - 2, w - 2, 1, lo)
	_r(canvas, x + w - 2, y + 1, 1, h - 2, lo)
	if state == ButtonState.ACTIVE:
		_r(canvas, x + 2, y + h - 3, w - 4, 1, color_named("amber"))
	if label != "":
		var label_color := text_color
		if label_color.a <= 0.0:
			if state == ButtonState.DISABLED:
				label_color = color_named("grey")
			elif state == ButtonState.HOVER or state == ButtonState.ACTIVE:
				label_color = color_named("white")
			else:
				label_color = color_named("amber")
		var off := 1.0 if pressed else 0.0
		var ty := y + floorf((h - 7.0) / 2.0) + off
		font.draw(canvas, label, Vector2(x + floorf(w / 2.0) + off, ty), TextStyle.new(label_color, HORIZONTAL_ALIGNMENT_CENTER, TextStyle.UI_SHADOW, scale))


## Segmentierter LED-Balken im Rechteck `area`, `ratio` 0..1. `segment` = 0 schaltet die Segmentierung ab.
func bar(canvas: CanvasItem, area: Rect2, ratio: float, color: Color = Color("#6ee26a"), segment: int = 3) -> void:
	var x := area.position.x
	var y := area.position.y
	var w := area.size.x
	var h := area.size.y
	_r(canvas, x, y, w, h, color_named("edgeDark"))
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


## Senkrechter LED-Balken im Rechteck `area` (z. B. Energieanzeige); `marker` (0..1) zeichnet eine weiße Marke, `-1` = keine.
func vbar(canvas: CanvasItem, area: Rect2, ratio: float, color: Color = Color("#6ee26a"), marker: float = -1.0) -> void:
	var x := area.position.x
	var y := area.position.y
	var w := area.size.x
	var h := area.size.y
	_r(canvas, x, y, w, h, color_named("edgeDark"))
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
		_r(canvas, x - 1, my, w + 2, 1, color_named("white"))


## Kleine bernsteinfarbene Überschrift mit Trennlinie (Panel-Kopf) ab `origin` über die Breite `w`.
func caption(canvas: CanvasItem, origin: Vector2, w: float, text: String) -> void:
	var x := origin.x
	var y := origin.y
	font.draw(canvas, text, origin, shadowed("amber"))
	var tw := font.measure(text) + 3
	_r(canvas, x + tw, y + 4, maxf(0.0, w - tw), 1, color_named("amberDark"))


# ------------------------------------------------------------ Spielfeld-Zeichen

## Auswahlklammern (Ecken mit Schatten, Armlänge höchstens 5 Pixel) um `rect`.
static func draw_selection_brackets(canvas: CanvasItem, rect: Rect2, color: Color) -> void:
	var x := rect.position.x
	var y := rect.position.y
	var w := rect.size.x
	var h := rect.size.y
	var l := minf(5.0, floorf(minf(w, h) / 3.0))
	var shadow := Color("#0a0b10")
	var seg := func(sx: float, sy: float, dx: float, dy: float) -> void:
		var rw := dx if dx != 0.0 else 1.0
		var rh := dy if dy != 0.0 else 1.0
		canvas.draw_rect(Rect2(sx + 1, sy + 1, rw, rh), shadow)
		canvas.draw_rect(Rect2(sx, sy, rw, rh), color)
	seg.call(x, y, l, 0.0)
	seg.call(x, y, 0.0, l)
	seg.call(x + w - l, y, l, 0.0)
	seg.call(x + w - 1.0, y, 0.0, l)
	seg.call(x, y + h - 1.0, l, 0.0)
	seg.call(x, y + h - l, 0.0, l)
	seg.call(x + w - l, y + h - 1.0, l, 0.0)
	seg.call(x + w - 1.0, y + h - l, 0.0, l)


## Lebensbalken über Einheiten und Gebäuden (grün > 60 %, gelb > 30 %, sonst rot), `ratio` 0..1.
static func draw_health_bar(canvas: CanvasItem, x: float, y: float, w: float, ratio: float) -> void:
	var r := clampf(ratio, 0.0, 1.0)
	canvas.draw_rect(Rect2(x - 1, y - 1, w + 2, 4), Color("#0a0b10"))
	canvas.draw_rect(Rect2(x, y, w, 2), Color("#2a1414"))
	var col := color_named("green") if r > 0.6 else (color_named("yellow") if r > 0.3 else color_named("red"))
	var fill := maxf(1.0, roundf(w * r))
	canvas.draw_rect(Rect2(x, y, fill, 2), col)
	canvas.draw_rect(Rect2(x, y, fill, 1), Color(1, 1, 1, 0.35))
	var i := 3
	while i < w:
		canvas.draw_rect(Rect2(x + i, y, 1, 2), Color("#0a0b10"))
		i += 4
