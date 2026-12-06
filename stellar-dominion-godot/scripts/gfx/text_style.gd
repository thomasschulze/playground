class_name TextStyle
extends RefCounted
## Darstellung von Pixel-Text (Parameterobjekt für `PixelFont.draw`/`draw_wrapped`): Farbe, Ausrichtung an der Position,
## Schattenfarbe und ganzzahlige Skalierung. Unveränderlich: die `with_*`-Methoden liefern eine abgewandelte Kopie, so dass
## ein Stil gefahrlos als Konstante/Feld einmal gebaut und jedes Bild wiederverwendet werden kann (kein Allokieren je Zeichnung).
## Gängige Stile: `plain(color)`, `shadowed(color)`, abgewandelt per `.with_align(HORIZONTAL_ALIGNMENT_CENTER)`, `.with_scale(2)`.

## Schattenfarbe „kein Schatten“ (voll transparent). Ein Schatten mit Alpha 0 wird ebenfalls nicht gezeichnet.
const NO_SHADOW := Color.TRANSPARENT
## Schattenfarbe der Oberfläche (fast schwarz).
const UI_SHADOW := Color("#05070a")
## Standardtextfarbe (Hellgrau).
const DEFAULT_COLOR := Color("#f2f4f0")
## Schlüsselversatz der Skalierungsvarianten im Zwischenspeicher (Ausrichtungen sind 0..3).
const _SCALE_KEY_BASE := 100

var color: Color:
	get:
		return _color
	set(_value):
		push_error("TextStyle ist unveränderlich (with_color benutzen)")
var align: HorizontalAlignment:
	get:
		return _align
	set(_value):
		push_error("TextStyle ist unveränderlich (with_align benutzen)")
var shadow: Color:
	get:
		return _shadow
	set(_value):
		push_error("TextStyle ist unveränderlich (with_shadow benutzen)")
var scale: int:
	get:
		return _scale
	set(_value):
		push_error("TextStyle ist unveränderlich (with_scale benutzen)")

var _color: Color
var _align: HorizontalAlignment
var _shadow: Color
var _scale: int
## Zwischenspeicher der abgewandelten Kopien: Schlüssel `align` bzw. `_SCALE_KEY_BASE + scale`.
var _variants: Dictionary = {}


func _init(text_color: Color = DEFAULT_COLOR, text_align: HorizontalAlignment = HORIZONTAL_ALIGNMENT_LEFT,
		shadow_color: Color = NO_SHADOW, text_scale: int = 1) -> void:
	_color = text_color
	_align = text_align
	_shadow = shadow_color
	_scale = text_scale


## Linksbündig, ohne Schatten, Maßstab 1.
static func plain(text_color: Color) -> TextStyle:
	return TextStyle.new(text_color)


## Linksbündig mit Schatten (Standard: `UI_SHADOW`), Maßstab 1.
static func shadowed(text_color: Color, shadow_color: Color = UI_SHADOW) -> TextStyle:
	return TextStyle.new(text_color, HORIZONTAL_ALIGNMENT_LEFT, shadow_color)


## Ob ein Schatten gezeichnet wird.
func has_shadow() -> bool:
	return _shadow.a > 0.0


func with_color(text_color: Color) -> TextStyle:
	return TextStyle.new(text_color, _align, _shadow, _scale)


func with_align(text_align: HorizontalAlignment) -> TextStyle:
	if text_align == _align:
		return self
	var variant: TextStyle = _variants.get(text_align)
	if variant == null:
		variant = TextStyle.new(_color, text_align, _shadow, _scale)
		_variants[text_align] = variant
	return variant


func with_shadow(shadow_color: Color = UI_SHADOW) -> TextStyle:
	return TextStyle.new(_color, _align, shadow_color, _scale)


func with_scale(text_scale: int) -> TextStyle:
	if text_scale == _scale:
		return self
	var variant: TextStyle = _variants.get(_SCALE_KEY_BASE + text_scale)
	if variant == null:
		variant = TextStyle.new(_color, _align, _shadow, text_scale)
		_variants[_SCALE_KEY_BASE + text_scale] = variant
	return variant
