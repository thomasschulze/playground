class_name OverlayLayer
extends Node2D
## Gefahrenfelder angekündigter Gegnerangriffe (Fairness-Regel!), Pfadvorschau, gültige Ziele, Flächenziele, Hover-Markierung.
## Gefahrenfelder stammen immer aus `actor.pending` – sie werden nie versteckt, solange der Angreifer oder das Feld sichtbar ist.

const TILE := Const.TILE

## Von der UI/Eingabe befüllt: {valid: Array[Vector2i], aoe: Array[Vector2i], path: Array[Vector2i], hover: Variant, color: Color, hover_actor: Variant}.
var overlays := {"valid": [], "aoe": [], "path": [], "hover": null, "color": Color("#ffd24a"), "hover_actor": null}

var _level: Level
var _effects: Effects
var _hatch: ImageTexture


func _init(effects: Effects) -> void:
	_effects = effects
	_hatch = _make_hatch()


func set_level(level: Level) -> void:
	_level = level


func clear_overlays() -> void:
	overlays["valid"] = []
	overlays["aoe"] = []
	overlays["path"] = []
	overlays["hover"] = null
	overlays["hover_actor"] = null


func _process(_dt: float) -> void:
	queue_redraw()


static func _make_hatch() -> ImageTexture:
	var img := Image.create(8, 8, false, Image.FORMAT_RGBA8)
	for y in 8:
		for x in 8:
			var m := (x + y) % 4
			if m == 0:
				img.set_pixel(x, y, Color(1.0, 60.0 / 255.0, 40.0 / 255.0, 0.55))
			elif m == 1:
				img.set_pixel(x, y, Color(1.0, 60.0 / 255.0, 40.0 / 255.0, 0.22))
	return ImageTexture.create_from_image(img)


func _draw() -> void:
	if _level == null:
		return
	_draw_danger()
	_draw_targets()


func danger_tiles() -> Array[Vector2i]:
	var out: Array[Vector2i] = []
	if _level == null:
		return out
	for a in _level.actors:
		if a.kind != "enemy" or a.pending == null or not a.alive:
			continue
		for t: Vector2i in a.pending["tiles"]:
			if _level.in_bounds(t.x, t.y) and not _level.is_wall(t.x, t.y) and (_level.is_visible_at(a.x, a.y) or _level.is_visible_at(t.x, t.y)):
				out.append(t)
	return out


func _draw_danger() -> void:
	var pulse := 0.55 + 0.35 * sin(_effects.time * 8.0)
	for a in _level.actors:
		if a.kind != "enemy" or a.pending == null or not a.alive:
			continue
		var attacker_visible := _level.is_visible_at(a.x, a.y)
		var tiles: Array = a.pending["tiles"]
		for t: Vector2i in tiles:
			if not _level.in_bounds(t.x, t.y) or _level.is_wall(t.x, t.y):
				continue
			if not (attacker_visible or _level.is_visible_at(t.x, t.y)):
				continue
			var r := Rect2(t.x * TILE + 1, t.y * TILE + 1, TILE - 2, TILE - 2)
			draw_rect(r, Color(1.0, 40.0 / 255.0, 30.0 / 255.0, 0.2 * pulse))
			draw_texture_rect(_hatch, r, true, Color(1, 1, 1, pulse))
			draw_rect(Rect2(t.x * TILE + 1.5, t.y * TILE + 1.5, TILE - 3, TILE - 3), Color(1.0, 70.0 / 255.0, 50.0 / 255.0, 0.55 + 0.4 * pulse), false, 1.0)
		if a.pending.get("kind", "") == "shot" and attacker_visible and not tiles.is_empty():
			var t0: Vector2i = tiles[0]
			draw_dashed_line(Vector2((a.x + 0.5) * TILE, (a.y + 0.45) * TILE), Vector2((t0.x + 0.5) * TILE, (t0.y + 0.5) * TILE), Color(1.0, 50.0 / 255.0, 40.0 / 255.0, 0.35 + 0.3 * pulse), 1.0, 3.0)


func _draw_targets() -> void:
	var o := overlays
	for t: Vector2i in o["valid"]:
		_rect(t, Color(80.0 / 255.0, 190.0 / 255.0, 1.0, 0.16), Color(120.0 / 255.0, 210.0 / 255.0, 1.0, 0.55))
	for t: Vector2i in o["aoe"]:
		_rect(t, Color(1.0, 170.0 / 255.0, 40.0 / 255.0, 0.25), Color(1.0, 200.0 / 255.0, 80.0 / 255.0, 0.7))
	var path: Array = o["path"]
	for i in path.size():
		var t: Vector2i = path[i]
		var last := i == path.size() - 1
		var s := 4.0 if last else 2.0
		draw_rect(Rect2(roundf((t.x + 0.5) * TILE - 1), roundf((t.y + 0.5) * TILE - 1), s, s), Color(1.0, 230.0 / 255.0, 120.0 / 255.0, 0.9) if last else Color(1, 1, 1, 0.5))
	if o["hover"] != null:
		var h: Vector2i = o["hover"]
		var col: Color = o["color"]
		var p := 0.6 + 0.4 * sin(_effects.time * 6.0)
		var c := Color(col, p)
		draw_rect(Rect2(h.x * TILE + 0.5, h.y * TILE + 0.5, TILE - 1, TILE - 1), c, false, 1.0)
		for corner in [Vector2(0, 0), Vector2(1, 0), Vector2(0, 1), Vector2(1, 1)]:
			draw_rect(Rect2(h.x * TILE + corner.x * (TILE - 3), h.y * TILE + corner.y * (TILE - 3), 3, 3), col)


func _rect(t: Vector2i, fill: Color, stroke: Color) -> void:
	draw_rect(Rect2(t.x * TILE + 1, t.y * TILE + 1, TILE - 2, TILE - 2), fill)
	draw_rect(Rect2(t.x * TILE + 1.5, t.y * TILE + 1.5, TILE - 3, TILE - 3), stroke, false, 1.0)
