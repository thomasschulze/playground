class_name TextMetricsPort
extends RefCounted
## Was die Oberfläche von der Schrift nur messen oder umbrechen (nicht zeichnen) will: Textbreite und Zeilenumbruch.
## Die Szene verdrahtet die echte Schrift dahinter (`PixelFontMetrics`); die Basisklasse ist ein Null-Objekt
## (Tests ohne Schrift): Breite 0, kein Umbruch.


## Breite einer Textzeile in Pixeln bei Vergrößerung `scale`.
func text_width(_text: String, _scale: int = 1) -> int:
	return 0


## Bricht `text` auf höchstens `max_width` Pixel pro Zeile um (`\n` bleibt ein Umbruch); ein einzelnes zu langes Wort bleibt ganz.
func wrap_text(text: String, _max_width: int, _scale: int = 1) -> PackedStringArray:
	return PackedStringArray([text])
