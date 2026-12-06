class_name WorldUiLayer
extends Node2D
## Beschriftungen in der Welt (Renderer.drawWorldUI): Lebensbalken, Statussymbole, Alert/Schlaf/Gefahr-Zeichen, Schadenszahlen,
## Sprechblasen, NPC-Namen, Gebäudeschilder im Lager. Alles in Weltpixeln (die Ebene liegt unter dem Kamera-Offset).

const TILE := Const.TILE
const FONT: Font = preload("res://assets/fonts/PixelifySans.ttf")
const OUTLINE: Array[Vector2] = [Vector2(-1, 0), Vector2(1, 0), Vector2(0, -1), Vector2(0, 1), Vector2(1, 1)]
## Gebäudeschilder des Lagers (Text, Kachel x, Kachel y, Farbe).
const SIGNS := [
	["Zur Letzten Batterie", 12, 8, "#ffb86a"],
	["Kommandantur", 26, 6, "#ffe0a0"],
	["Werkstatt Lötzinn", 41, 8, "#7fe8ff"],
	["Sanitäter Kleber", 11, 27, "#ff7a7a"],
	["Schrott-Schorsch", 34, 24, "#e8c070"],
]

var overlays: OverlayLayer

var _atlas: ArtAtlas
var _effects: Effects
var _entities: EntityLayer
var _level: Level
var _player: Actor


func _init(atlas: ArtAtlas, effects: Effects, entities: EntityLayer) -> void:
	_atlas = atlas
	_effects = effects
	_entities = entities


func set_level(level: Level, player: Actor) -> void:
	_level = level
	_player = player


func _process(_dt: float) -> void:
	queue_redraw()


func _draw() -> void:
	if _level == null:
		return
	_draw_actor_labels()
	_draw_floats()
	_draw_barks()
	_draw_npc_names()
	if _level.biome == "lager":
		_draw_signs()


func _outline(txt: String, pos: Vector2, col: Color, size: int = 8) -> void:
	var w := FONT.get_string_size(txt, HORIZONTAL_ALIGNMENT_LEFT, -1, size).x
	var p := Vector2(roundf(pos.x - w / 2.0), roundf(pos.y))
	var dark := Color(5.0 / 255.0, 6.0 / 255.0, 10.0 / 255.0, col.a)
	for o in OUTLINE:
		draw_string(FONT, p + o, txt, HORIZONTAL_ALIGNMENT_LEFT, -1, size, dark)
	draw_string(FONT, p, txt, HORIZONTAL_ALIGNMENT_LEFT, -1, size, col)


func _draw_actor_labels() -> void:
	var hover: Variant = overlays.overlays["hover_actor"] if overlays != null else null
	for a in _level.actors:
		if a.kind != "enemy" or not a.alive or not _level.is_visible_at(a.x, a.y):
			continue
		var v: ActorView = _entities.views.get(a)
		if v == null:
			continue
		var cx := v.px + 16
		var top := v.drawn.position.y - 2
		var frac := float(a.hp) / float(a.max_hp)
		var w := 26 if a.big else 18
		var bx := roundf(cx - w / 2.0)
		var by := roundf(top - 3)
		if frac < 1.0 or a.big or is_same(hover, a):
			draw_rect(Rect2(bx - 1, by - 1, w + 2, 4), Color("#05060a"))
			draw_rect(Rect2(bx, by, w, 2), Color("#4a1418"))
			var fw := maxf(1.0, roundf(w * frac))
			draw_rect(Rect2(bx, by, fw, 2), Color("#d83a32") if frac > 0.5 else (Color("#e0701a") if frac > 0.25 else Color("#ffb02a")))
			draw_rect(Rect2(bx, by, fw, 1), Color(1, 1, 1, 0.35))
		var ix := roundf(cx - (a.statuses.size() * 9) / 2.0)
		for s: Dictionary in a.statuses:
			draw_texture_rect(_atlas.status_icon(s["id"]), Rect2(ix, by - 10, 8, 8), false)
			ix += 9
		if v.alert > 0.0:
			_outline("!", Vector2(cx, by - 8 - (1.0 - v.alert) * 3.0), Color("#ffd24a"))
		if a.state == "sleep":
			_outline("z", Vector2(cx + 6, by - 4 - sin(_effects.time * 2.0) * 2.0), Color("#a8c8ff"))
		if a.pending != null:
			_outline("!", Vector2(cx, by - 8), Color("#ff4a3a"))


func _draw_floats() -> void:
	for f: Dictionary in _effects.floats:
		if f["t"] < 0.0:
			continue
		var k: float = f["t"] / f["life"]
		var pos := Vector2((f["tx"] + 0.5) * TILE, f["ty"] * TILE - 6 - f["off"] - k * 18.0 - sin(minf(1.0, k * 3.0) * PI) * 4.0)
		var alpha := 1.0 - (k - 0.7) / 0.3 if k > 0.7 else 1.0
		var c: Color = f["color"]
		_outline(f["text"], pos, Color(c, alpha), 11 if f["big"] else 9)


func _wrap(text: String, max_w: float, size: int) -> PackedStringArray:
	var lines := PackedStringArray()
	var cur := ""
	for word in text.split(" "):
		var t := (cur + " " + word) if cur != "" else word
		if FONT.get_string_size(t, HORIZONTAL_ALIGNMENT_LEFT, -1, size).x > max_w and cur != "":
			lines.append(cur)
			cur = word
		else:
			cur = t
	if cur != "":
		lines.append(cur)
	return lines


func _draw_barks() -> void:
	for b: Dictionary in _effects.barks:
		var actor: Actor = b["actor"]
		var v: ActorView = _entities.views.get(actor)
		if v == null or not _level.is_visible_at(actor.x, actor.y):
			continue
		var lines := _wrap(b["text"], 92.0, 7)
		var wmax := 0.0
		for l in lines:
			wmax = maxf(wmax, FONT.get_string_size(l, HORIZONTAL_ALIGNMENT_LEFT, -1, 7).x)
		var w := wmax + 8
		var h := lines.size() * 8 + 6
		var cx := roundf(v.px + 16)
		var by := roundf(v.drawn.position.y - 18 - h)
		var t: float = b["t"]
		var life: float = b["life"]
		var a := t / 0.15 if t < 0.15 else ((life - t) / 0.4 if t > life - 0.4 else 1.0)
		var robot := actor.robot
		var bg := Color("#16222a") if robot else Color("#2a2620")
		var dark := Color(5.0 / 255.0, 6.0 / 255.0, 10.0 / 255.0, a)
		draw_rect(Rect2(cx - w / 2 - 1, by - 1, w + 2, h + 2), dark)
		draw_rect(Rect2(cx - w / 2, by, w, h), Color(bg, a))
		draw_rect(Rect2(cx - w / 2, by, w, 1), Color(Color("#3fe0ff") if robot else Color("#e8d8b0"), a))
		draw_rect(Rect2(cx - 1, by + h, 3, 2), dark)
		draw_rect(Rect2(cx - 1, by + h, 3, 1), Color(bg, a))
		var tc := Color(Color("#bff6ff") if robot else Color("#fff0d0"), a)
		for i in lines.size():
			var lw := FONT.get_string_size(lines[i], HORIZONTAL_ALIGNMENT_LEFT, -1, 7).x
			draw_string(FONT, Vector2(roundf(cx - lw / 2.0), by + 8 + i * 8), lines[i], HORIZONTAL_ALIGNMENT_LEFT, -1, 7, tc)


func _draw_npc_names() -> void:
	for a in _level.actors:
		if a.kind != "npc":
			continue
		var v: ActorView = _entities.views.get(a)
		if v == null or not v.visible or Const.dist(a, _player) > 5:
			continue
		_outline(a.name, Vector2(v.px + 16, v.drawn.position.y - 4), Color(a.color) if a.color != "" else Color.WHITE, 7)


func _draw_signs() -> void:
	for s: Array in SIGNS:
		if not _level.is_explored_at(s[1], s[2]):
			continue
		var fl := 0.8 + 0.2 * sin(_effects.time * 3.0 + s[1])
		var col := Color(s[3])
		_outline(s[0], Vector2(s[1] * TILE + 16, s[2] * TILE + 12), Color(col, fl), 7)
