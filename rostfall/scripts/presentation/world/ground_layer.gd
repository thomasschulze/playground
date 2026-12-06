class_name GroundLayer
extends Node2D
## Bodendekor (Props mit `ground`) und liegende Gegenstände – unter Gefahrenfeldern und Akteuren (Renderer.draw, Abschnitt Bodenobjekte).

const TILE := Const.TILE
const RARITY_COLORS: Array[Color] = [Color("#c8c8d0"), Color("#7fd16a"), Color("#52a8ff"), Color("#c277ff"), Color("#ff9a2e")]

var _atlas: ArtAtlas
var _effects: Effects
var _level: Level
var _glow_tex: Array[GradientTexture2D] = []


func _init(atlas: ArtAtlas, effects: Effects) -> void:
	_atlas = atlas
	_effects = effects
	for c in RARITY_COLORS:
		var g := Gradient.new()
		g.colors = PackedColorArray([Color(c, 170.0 / 255.0), Color(c, 0.0)])
		var t := GradientTexture2D.new()
		t.gradient = g
		t.fill = GradientTexture2D.FILL_RADIAL
		t.fill_from = Vector2(0.5, 0.5)
		t.fill_to = Vector2(1.0, 0.5)
		t.width = 32
		t.height = 32
		_glow_tex.append(t)


func set_level(level: Level) -> void:
	_level = level


func _process(_dt: float) -> void:
	queue_redraw()


func _draw() -> void:
	if _level == null:
		return
	var time := _effects.time
	for pr in _level.props:
		if pr.get("dead", false) or not _level.is_explored_at(pr["x"], pr["y"]):
			continue
		var art := _atlas.prop(pr["type"], int(pr["id"]))
		if not art["ground"]:
			continue
		var f: int = int(floor(time * art["fps"] + int(pr["id"]))) % art["frames"].size() if art["fps"] > 0.0 else 0
		draw_texture(art["frames"][f], Vector2(pr["x"] * TILE + 16 - art["w"] / 2.0, pr["y"] * TILE + 32 - art["h"] - 4))
	for g in _level.items:
		if not _level.is_explored_at(g["x"], g["y"]):
			continue
		_draw_item(g, time)


func _draw_item(g: Dictionary, time: float) -> void:
	var it: Dictionary = g["item"]
	var px: float = g["x"] * TILE
	var py: float = g["y"] * TILE
	var bob := sin(time * 2.5 + g["x"] * 3 + g["y"]) * 1.2
	var rar := int(it.get("rarity", 0))
	if it.get("cat", "") == "gold":
		draw_texture_rect(_atlas.item_icon("gold"), Rect2(px + 8, py + 10 + bob, 16, 16), false)
		return
	draw_set_transform(Vector2(px + 16, py + 26), 0.0, Vector2(1.0, 2.5 / 7.0))
	draw_circle(Vector2.ZERO, 7.0, Color(0, 0, 0, 0.3))
	draw_set_transform(Vector2.ZERO, 0.0, Vector2.ONE)
	if rar > 0:
		draw_texture_rect(_glow_tex[rar], Rect2(px + 2, py + 6, 28, 28), false)
	var icon := _atlas.item_icon(String(it.get("icon", "scrap")))
	if icon == null:
		icon = _atlas.item_icon("scrap")
	draw_texture_rect(icon, Rect2(px + 6, py + 6 + bob, 20, 20), false)
	if rar > 0 and _level.is_visible_at(g["x"], g["y"]) and _effects.rand() < 0.05:
		_effects.particles.add({"x": px + 8 + _effects.rand() * 16, "y": py + 22, "vy": -10.0, "life": 0.8, "color": RARITY_COLORS[rar], "glow": true})
