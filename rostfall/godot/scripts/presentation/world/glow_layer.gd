class_name GlowLayer
extends Node2D
## Additive Ebene nach Licht und Nebel (Renderer.drawGlow): leuchtende Pixel von Props und Akteuren, Server-LEDs, Ringe,
## Leuchtpartikel und elektrische Blitze/Plasma-Geschosse.

const TileTable = preload("res://scripts/data/tiles.gd")

const TILE := Const.TILE

var view_rect := Rect2()  # sichtbarer Weltausschnitt (Culling)

var _atlas: ArtAtlas
var _effects: Effects
var _entities: EntityLayer
var _level: Level
var _leds: Array[Dictionary] = []


func _init(atlas: ArtAtlas, effects: Effects, entities: EntityLayer) -> void:
	_atlas = atlas
	_effects = effects
	_entities = entities
	var m := CanvasItemMaterial.new()
	m.blend_mode = CanvasItemMaterial.BLEND_MODE_ADD
	material = m


func set_level(level: Level) -> void:
	_level = level
	_leds.clear()
	var server: int = TileTable.T["SERVERWAND"]
	for y in level.h:
		for x in level.w:
			if level.tiles[y * level.w + x] == server and not level.is_wall(x, y + 1):
				for led: Array in _atlas.leds(level.variant[y * level.w + x] % 6):
					_leds.append({"x": x * TILE + int(led[0]), "y": y * TILE + int(led[1]), "ph": float(led[2])})


func _process(_dt: float) -> void:
	queue_redraw()


func _draw() -> void:
	if _level == null:
		return
	var time := _effects.time
	var area := view_rect.grow(TILE)
	for pv in _entities.prop_views():
		if not pv.visible or not area.has_point(pv.position):
			continue
		var pr := pv.prop
		var a := pv.current_art()
		var f := pv.frame_index(time) if not (pr["type"] == "truhe" and pr.get("opened", false)) else 0
		var g: Texture2D = a["glow"][f] if f < a["glow"].size() else null
		if g == null:
			continue
		var alpha := 0.85 if _level.is_visible_at(pr["x"], pr["y"]) else 0.3
		if pr["type"] == "terminal":
			alpha *= 0.8 + 0.2 * sin(time * 7.0 + int(pr["id"]))
		draw_texture(g, Vector2(pr["x"] * TILE + 16 - a["w"] / 2.0, pr["y"] * TILE + 32 - a["h"]), Color(1, 1, 1, alpha))
	for a in _level.actors:
		if not a.alive:
			continue
		var v: ActorView = _entities.views.get(a)
		if v == null or not v.visible:
			continue
		var gl: Texture2D = v.glow_texture()
		if gl == null:
			continue
		var tint := Color(1, 1, 1, 0.25 if a.has_status("betaeubt") else 1.0)
		var r := v.drawn
		if v.facing < 0:
			draw_set_transform(Vector2(r.position.x + r.size.x, r.position.y), 0.0, Vector2(-1, 1))
			draw_texture(gl, Vector2.ZERO, tint)
			draw_set_transform(Vector2.ZERO, 0.0, Vector2.ONE)
		else:
			draw_texture(gl, r.position, tint)
	for l in _leds:
		var lx := floori(l["x"] / float(TILE))
		var ly := floori(l["y"] / float(TILE))
		if not _level.is_explored_at(lx, ly) or not area.has_point(Vector2(l["x"], l["y"])):
			continue
		if sin(time * (2.0 + l["ph"] * 5.0) + l["ph"] * 40.0) <= 0.1:
			continue
		var col := Color("#2fe0ff") if l["ph"] < 0.5 else (Color("#4aff8a") if l["ph"] < 0.85 else Color("#ff5a3a"))
		draw_rect(Rect2(l["x"], l["y"], 1, 1), col)
	for r: Dictionary in _effects.rings:
		var k: float = r["t"] / r["dur"]
		if k < 0.0 or k > 1.0:
			continue
		var thin: bool = r["thin"]
		var c: Color = r["color"]
		draw_set_transform(Vector2(r["x"], r["y"]), 0.0, Vector2(1.0, 0.5 if thin else 0.8))
		draw_arc(Vector2.ZERO, maxf(0.5, r["r"] * k), 0.0, TAU, 36, Color(c, (1.0 - k) * (0.5 if thin else 0.9)), 1.0 if thin else 2.0)
		draw_set_transform(Vector2.ZERO, 0.0, Vector2.ONE)
	for p: Dictionary in _effects.particles.list:
		if not p["glow"] or p["delay"] > 0.0:
			continue
		var t: float = p["life"] / p["max"]
		draw_rect(Rect2(roundf(p["x"] - 1), roundf(p["y"] - 1), 3, 3), Color(p["color"], minf(1.0, t) * 0.7))
	for pr: Dictionary in _effects.projectiles:
		if pr["kind"] == "zap" or pr["kind"] == "plasma":
			_draw_zap(pr)


func _draw_zap(pr: Dictionary) -> void:
	var k := minf(1.0, pr["t"] / pr["dur"])
	var life := 1.0 - maxf(0.0, pr["t"] - pr["dur"]) / 0.12
	var cx: float = pr["fx"] + (pr["tx"] - pr["fx"]) * k
	var cy: float = pr["fy"] + (pr["ty"] - pr["fy"]) * k
	var n := 7
	var seed_i := int(floor(_effects.time * 30.0))
	for pass_i in 2:
		var col := Color("#e8ffff") if pass_i == 1 else (Color(1.0, 90.0 / 255.0, 60.0 / 255.0, 0.8) if pr["kind"] == "plasma" else Color(63.0 / 255.0, 224.0 / 255.0, 1.0, 0.8))
		col.a *= life
		var pts := PackedVector2Array([Vector2(pr["fx"], pr["fy"])])
		for i in range(1, n):
			var t := float(i) / n
			var j := (Rng.hash2(i, seed_i, pass_i + 3) - 0.5) * 8.0 * sin(t * PI)
			var tt := minf(t, k)
			pts.append(Vector2(pr["fx"] + (pr["tx"] - pr["fx"]) * tt + j, pr["fy"] + (pr["ty"] - pr["fy"]) * tt + j * 0.6))
		pts.append(Vector2(cx, cy))
		draw_polyline(pts, col, 1.0 if pass_i == 1 else 3.0)
