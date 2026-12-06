class_name UiCursors
extends RefCounted
## Gebackene Mauszeiger (`assets/sprites/cursors`): 19 Arten × 2 Puls-Phasen, Hotspot im Atlas-Anker.
## Arten: default, select, move, attack, enter, deploy, harvest, sell, repair, nope, place, scroll-n … scroll-nw.

var _atlas: SpriteAtlas


func _init() -> void:
	_atlas = SpriteAtlas.load_atlas("cursors")


## Zeichnet den Zeiger mit dem Hotspot auf `pos`; `t` (Sekunden) wählt die Puls-Phase wie `Math.floor(t*6) % 2`.
func draw(canvas: CanvasItem, kind: String, pos: Vector2, t: float = 0.0) -> void:
	var pulse := int(floorf(t * 6.0)) % 2
	var key := "%s/%d" % [kind, pulse]
	if not _atlas.has_frame(key):
		key = "default/%d" % pulse
	_atlas.frame(key).draw(canvas, pos)
