class_name UiStyle
extends RefCounted
## Gemeinsame Farben und Bausteine der Oberfläche (src/ui/style.css): Paletten, Panel-Stile und kleine Fabrikfunktionen für
## Beschriftungen und Knöpfe. Rein statisch, keine Szenenabhängigkeit außer den erzeugten Controls.

const FONT: Font = preload("res://assets/fonts/PixelifySans.ttf")

const BG := Color("#10131a")
const BG_SOFT := Color("#171b25")
const BORDER := Color("#3a4252")
const BORDER_HI := Color("#6a7488")
const TEXT := Color("#d8dce6")
const MUTED := Color("#8b93a4")
const GOLD := Color("#ffd24a")
const GOOD := "#7fd16a"
const BAD := "#ff6a5a"
const WARN := "#ff9a6a"
const HP := Color("#d83a32")
const HP_LOW := Color("#ffb02a")
const XP := Color("#5aa8ff")
const SHIELD := Color("#7fe8ff")


static func box(fill: Color = BG, border: Color = BORDER, radius: int = 2, border_width: int = 1, margin: int = 6) -> StyleBoxFlat:
	var s := StyleBoxFlat.new()
	s.bg_color = fill
	s.border_color = border
	s.set_border_width_all(border_width)
	s.set_corner_radius_all(radius)
	s.set_content_margin_all(margin)
	return s


static func panel(fill: Color = BG, border: Color = BORDER, margin: int = 10) -> PanelContainer:
	var p := PanelContainer.new()
	p.add_theme_stylebox_override("panel", box(fill, border, 3, 1, margin))
	return p


static func label(text: String, color: Color = TEXT, size: int = 16) -> Label:
	var l := Label.new()
	l.text = text
	l.add_theme_color_override("font_color", color)
	l.add_theme_font_size_override("font_size", size)
	l.mouse_filter = Control.MOUSE_FILTER_IGNORE
	return l


## Mehrzeiliger Text mit BBCode, passt seine Höhe dem Inhalt an.
static func rich(bbcode: String, size: int = 16, width: float = 0.0) -> RichTextLabel:
	var r := RichTextLabel.new()
	r.bbcode_enabled = true
	r.fit_content = true
	r.scroll_active = false
	r.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
	r.mouse_filter = Control.MOUSE_FILTER_IGNORE
	r.add_theme_font_size_override("normal_font_size", size)
	r.add_theme_font_size_override("bold_font_size", size)
	r.add_theme_color_override("default_color", TEXT)
	if width > 0.0:
		r.custom_minimum_size.x = width
	r.text = bbcode
	return r


static func button(text: String, gold: bool = false, big: bool = false) -> Button:
	var b := Button.new()
	b.text = text
	b.focus_mode = Control.FOCUS_NONE
	b.add_theme_font_size_override("font_size", 20 if big else 16)
	var fill := Color("#2a2410") if gold else BG_SOFT
	var edge := GOLD if gold else BORDER_HI
	b.add_theme_stylebox_override("normal", box(fill, edge, 2, 1, 8))
	b.add_theme_stylebox_override("hover", box(fill.lightened(0.15), edge, 2, 1, 8))
	b.add_theme_stylebox_override("pressed", box(fill.darkened(0.2), edge, 2, 1, 8))
	b.add_theme_stylebox_override("disabled", box(BG, BORDER, 2, 1, 8))
	b.add_theme_color_override("font_color", GOLD if gold else TEXT)
	b.add_theme_color_override("font_disabled_color", MUTED)
	return b


static func escape_bbcode(s: String) -> String:
	return s.replace("[", "[lb]")


## Pixel-Icon in fester Größe (Nearest-Filter, Seitenverhältnis bleibt).
static func icon(texture: Texture2D, size: float = 40.0) -> TextureRect:
	var t := TextureRect.new()
	t.texture = texture
	t.custom_minimum_size = Vector2(size, size)
	t.expand_mode = TextureRect.EXPAND_IGNORE_SIZE
	t.stretch_mode = TextureRect.STRETCH_KEEP_ASPECT_CENTERED
	t.texture_filter = CanvasItem.TEXTURE_FILTER_NEAREST
	t.mouse_filter = Control.MOUSE_FILTER_IGNORE
	return t


static func sep(height: float = 1.0) -> ColorRect:
	var r := ColorRect.new()
	r.color = BORDER
	r.custom_minimum_size.y = height
	r.mouse_filter = Control.MOUSE_FILTER_IGNORE
	return r
