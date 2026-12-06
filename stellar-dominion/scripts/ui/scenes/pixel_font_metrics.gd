class_name PixelFontMetrics
extends TextMetricsPort
## Textmaße und Umbruch über den Pixel-Font (Adapter für den Port `TextMetricsPort`, gebaut in der Spielszene).

var _font: PixelFont


func _init(font: PixelFont) -> void:
	_font = font


func text_width(text: String, scale: int = 1) -> int:
	return _font.measure(text, scale)


func wrap_text(text: String, max_width: int, scale: int = 1) -> PackedStringArray:
	return _font.wrap_text(text, max_width, scale)
