class_name UiCursors
extends RefCounted
## Gebackene Mauszeiger (`assets/sprites/cursors`): 19 Arten × 2 Puls-Phasen, Hotspot im Atlas-Anker.
## Die Arten stehen im Enum `UiCursors.Kind`; `atlas_key` liefert den Schlüssel im Atlas.


## Zeigerarten. Jede Art hat in `_ATLAS_KEYS` den Schlüssel ihrer Bilder im Atlas `cursors`.
enum Kind {
	DEFAULT,
	SELECT,
	MOVE,
	ATTACK,
	ENTER,
	DEPLOY,
	HARVEST,
	SELL,
	REPAIR,
	NOPE,
	PLACE,
	SCROLL_N,
	SCROLL_NE,
	SCROLL_E,
	SCROLL_SE,
	SCROLL_S,
	SCROLL_SW,
	SCROLL_W,
	SCROLL_NW,
}

const _ATLAS_KEYS := {
	Kind.DEFAULT: "default",
	Kind.SELECT: "select",
	Kind.MOVE: "move",
	Kind.ATTACK: "attack",
	Kind.ENTER: "enter",
	Kind.DEPLOY: "deploy",
	Kind.HARVEST: "harvest",
	Kind.SELL: "sell",
	Kind.REPAIR: "repair",
	Kind.NOPE: "nope",
	Kind.PLACE: "place",
	Kind.SCROLL_N: "scroll-n",
	Kind.SCROLL_NE: "scroll-ne",
	Kind.SCROLL_E: "scroll-e",
	Kind.SCROLL_SE: "scroll-se",
	Kind.SCROLL_S: "scroll-s",
	Kind.SCROLL_SW: "scroll-sw",
	Kind.SCROLL_W: "scroll-w",
	Kind.SCROLL_NW: "scroll-nw",
}

var _atlas: SpriteAtlas


func _init() -> void:
	_atlas = SpriteAtlas.load_atlas("cursors")


## Atlas-Schlüssel (ohne Phase) einer Zeigerart, z. B. `"scroll-n"`.
static func atlas_key(kind: Kind) -> String:
	return _ATLAS_KEYS[kind]


## Zeichnet den Zeiger mit dem Hotspot auf `pos`; `time` (Sekunden) wählt die Puls-Phase wie `Math.floor(t*6) % 2`.
func draw(canvas: CanvasItem, kind: Kind, pos: Vector2, time: float = 0.0) -> void:
	var pulse := int(floorf(time * 6.0)) % 2
	_atlas.frame("%s/%d" % [atlas_key(kind), pulse]).draw(canvas, pos)
