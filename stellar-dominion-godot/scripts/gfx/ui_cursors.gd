class_name UiCursors
extends RefCounted
## Gebackene Mauszeiger (`assets/sprites/cursors`): 19 Arten × 2 Puls-Phasen, Hotspot im Atlas-Anker.
## Die Arten stehen als `StringName`-Konstanten in `UiCursors.Kind` (die Namen sind die Atlas-Schlüssel).


## Namen der Zeigerarten. Ein unbekannter Name fällt beim Zeichnen auf `DEFAULT` zurück.
class Kind:
	const DEFAULT := &"default"
	const SELECT := &"select"
	const MOVE := &"move"
	const ATTACK := &"attack"
	const ENTER := &"enter"
	const DEPLOY := &"deploy"
	const HARVEST := &"harvest"
	const SELL := &"sell"
	const REPAIR := &"repair"
	const NOPE := &"nope"
	const PLACE := &"place"
	const SCROLL_N := &"scroll-n"
	const SCROLL_NE := &"scroll-ne"
	const SCROLL_E := &"scroll-e"
	const SCROLL_SE := &"scroll-se"
	const SCROLL_S := &"scroll-s"
	const SCROLL_SW := &"scroll-sw"
	const SCROLL_W := &"scroll-w"
	const SCROLL_NW := &"scroll-nw"

var _atlas: SpriteAtlas


func _init() -> void:
	_atlas = SpriteAtlas.load_atlas("cursors")


## Zeichnet den Zeiger mit dem Hotspot auf `pos`; `t` (Sekunden) wählt die Puls-Phase wie `Math.floor(t*6) % 2`.
func draw(canvas: CanvasItem, kind: StringName, pos: Vector2, t: float = 0.0) -> void:
	var pulse := int(floorf(t * 6.0)) % 2
	var key := "%s/%d" % [kind, pulse]
	if not _atlas.has_frame(key):
		key = "%s/%d" % [Kind.DEFAULT, pulse]
	_atlas.frame(key).draw(canvas, pos)
