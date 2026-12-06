class_name PixelFont
extends RefCounted
## Proportionaler Pixel-Font (Port von gfx/font.js) auf dem gebackenen Glyphen-Atlas `assets/fonts/pixel_font.*`.
## Zeichnet auf ein beliebiges `CanvasItem`; Farbe über Modulate, ganzzahlige Skalierung.
## Ausrichtung mit Godots `HorizontalAlignment` (links/Mitte/rechts; `FILL` verhält sich wie links); Farbe, Ausrichtung, Schatten und
## Skalierung kommen als `TextStyle`.

const ALIASES := { "–": "-", "—": "-", "„": "\"", "“": "\"", "”": "\"", "‚": "'", "‘": "'", "’": "'", "×": "x", " ": " " }

## Zeilenabstand in Pixeln (nur lesbar, kommt aus der gebackenen Font-Beschreibung).
var line_height: int:
	get:
		return _line_height
	set(_value):
		push_error("PixelFont.line_height ist schreibgeschützt")
## Höhe einer Glyphenzelle in Pixeln (nur lesbar).
var cell_h: int:
	get:
		return _cell_h
	set(_value):
		push_error("PixelFont.cell_h ist schreibgeschützt")
## Breite eines Leerzeichens in Pixeln (nur lesbar).
var space_advance: int:
	get:
		return _space_advance
	set(_value):
		push_error("PixelFont.space_advance ist schreibgeschützt")

var _line_height := 10
var _cell_h := 7
var _space_advance := 3
var _glyphs: Dictionary = {}
var _atlas: Texture2D
var _atlas_image: Image


func _init() -> void:
	var meta: Dictionary = JSON.parse_string(FileAccess.get_file_as_string("res://assets/fonts/pixel_font.json"))
	_glyphs = meta["glyphs"]
	_line_height = int(meta["lineHeight"])
	_cell_h = int(meta["cellH"])
	_space_advance = int(meta["spaceAdvance"])
	_atlas = load("res://assets/fonts/pixel_font.png") as Texture2D


## [x, breite] des Glyphen für ein Zeichen (mit Aliasen, Großschreibung und `?` als Rückfall).
func _glyph(ch: String) -> Array:
	var g: Variant = _glyphs.get(ch)
	if g == null:
		g = _glyphs.get(ALIASES.get(ch, ""))
	if g == null:
		g = _glyphs.get(ch.to_upper())
	if g == null:
		g = _glyphs["?"]
	return g


## Breite einer Zeile in Pixeln.
func measure(text: String, scale: int = 1) -> int:
	var w := 0
	for ch in text:
		if ch == " ":
			w += space_advance
			continue
		w += int(_glyph(ch)[1]) + 1
	return maxi(0, w - 1) * scale


## Zeichnet Text (mehrere Zeilen mit `\n`) ab `pos` im Stil `style` (Ausrichtung an `pos.x`, Schatten, Skalierung).
## Gibt die Breite der breitesten Zeile zurück.
func draw(canvas: CanvasItem, text: String, pos: Vector2, style: TextStyle) -> int:
	var max_w := 0
	var scale := style.scale
	var align := style.align
	var shadow := style.shadow
	var lines := text.split("\n")
	for i in lines.size():
		var line := lines[i]
		var ly := pos.y + float(i * line_height * scale)
		var w := measure(line, scale)
		max_w = maxi(max_w, w)
		var lx := pos.x
		if align == HORIZONTAL_ALIGNMENT_CENTER:
			lx = pos.x - floorf(float(w) / 2.0)
		elif align == HORIZONTAL_ALIGNMENT_RIGHT:
			lx = pos.x - float(w)
		if shadow.a > 0.0:
			_draw_line(canvas, line, lx + scale, ly + scale, shadow, scale)
		_draw_line(canvas, line, lx, ly, style.color, scale)
	return max_w


func _draw_line(canvas: CanvasItem, line: String, x: float, y: float, color: Color, scale: int) -> void:
	var cx := roundf(x)
	var cy := roundf(y)
	for ch in line:
		if ch == " ":
			cx += float(space_advance * scale)
			continue
		var g := _glyph(ch)
		var gw := int(g[1])
		canvas.draw_texture_rect_region(_atlas, Rect2(cx, cy, gw * scale, cell_h * scale), Rect2(float(g[0]), 0.0, gw, cell_h), color)
		cx += float((gw + 1) * scale)


## Schwarz-Weiß-Maske des Textes (Glyphenpixel als weiße, deckende Pixel) in einem `width` × `height` großen Bild; die
## linke obere Ecke des Textes liegt bei `offset`. Grundlage des Pixel-Logos.
func render_mask(text: String, width: int, height: int, offset: Vector2i = Vector2i.ZERO) -> Image:
	var mask := Image.create(width, height, false, Image.FORMAT_RGBA8)
	if _atlas_image == null:
		_atlas_image = _atlas.get_image()
		if _atlas_image.is_compressed():
			_atlas_image.decompress()
		_atlas_image.convert(Image.FORMAT_RGBA8)
	var cx := offset.x
	for ch in text:
		if ch == " ":
			cx += space_advance
			continue
		var g := _glyph(ch)
		var gw := int(g[1])
		mask.blit_rect(_atlas_image, Rect2i(int(g[0]), 0, gw, cell_h), Vector2i(cx, offset.y))
		cx += gw + 1
	return mask


## Einfacher Zeilenumbruch auf `max_width` Pixel; respektiert `\n`.
func wrap_text(text: String, max_width: int, scale: int = 1) -> PackedStringArray:
	var out := PackedStringArray()
	for para in text.split("\n"):
		var line := ""
		for word in para.split(" "):
			var candidate: String = line + " " + word if line != "" else word
			if measure(candidate, scale) <= max_width or line == "":
				line = candidate
			else:
				out.append(line)
				line = word
		out.append(line)
	return out


## Umgebrochener Text; gibt die Zeilenzahl zurück.
func draw_wrapped(canvas: CanvasItem, text: String, pos: Vector2, max_width: int, style: TextStyle) -> int:
	var lines := wrap_text(text, max_width, style.scale)
	draw(canvas, "\n".join(lines), pos, style)
	return lines.size()
