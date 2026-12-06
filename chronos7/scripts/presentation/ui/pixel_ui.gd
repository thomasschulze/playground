class_name PixelUI
extends RefCounted
## Shared look of the interface: fonts, colours and small node factories.

const FONT_TEXT := "res://assets/fonts/chronos_text.fnt"
const FONT_BOLD := "res://assets/fonts/chronos_bold.fnt"
const FONT_OUTLINE := "res://assets/fonts/chronos_outline.fnt"
## Sleek holo look: cool white text, amber and cyan readouts on dark glass.
const LIGHT := Color("e4ecf0")
const AMBER := Color("ffc65a")
const CYAN := Color("48cad2")
const DIM := Color("7c8794")
const GLASS := Color(0.03, 0.045, 0.065, 0.92)


static func label(text := "", font_path := FONT_TEXT, color := LIGHT) -> Label:
	var l := Label.new()
	l.text = text
	l.add_theme_font_override("font", load(font_path))
	l.add_theme_color_override("font_color", color)
	l.mouse_filter = Control.MOUSE_FILTER_IGNORE
	return l


static func texture_rect(path: String) -> TextureRect:
	var t := TextureRect.new()
	t.texture = load(path)
	t.texture_filter = CanvasItem.TEXTURE_FILTER_NEAREST
	t.stretch_mode = TextureRect.STRETCH_KEEP
	return t


static func item_icon_path(item_id: String) -> String:
	return "res://assets/items/%s.png" % item_id
