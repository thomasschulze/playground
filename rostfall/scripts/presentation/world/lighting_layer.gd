class_name LightingLayer
extends SubViewport
## Lichtpuffer (Lighting.render in JS): Umgebungsfarbe + additive Lichtquellen (Sprites mit Shader: radialer Verlauf × Sichtmaske,
## damit Wände Schatten werfen). Das Ergebnis liest `light_composite.gdshader` als Textur und multipliziert es auf die Szene.

const TILE := Const.TILE
const LIGHT_SHADER := preload("res://assets/shaders/light_sprite.gdshader")
## Umgebungsfarben je Biom. Gegenüber JS (ruinen #6c7ca8, fabrik #6a5a58, kern #38486e) in Phase 7 angehoben: Die Ruinen waren zu dunkel,
## der Kern war am Rand kaum lesbar (Messung: tools/light_stats.py).
const AMBIENT := {
	"lager": Color("#8088b0"),
	"ruinen": Color("#7886b2"),
	"fabrik": Color("#726260"),
	"kern": Color("#46587e"),
}

var _ambient := ColorRect.new()
var _lights_root := Node2D.new()
var _flash := ColorRect.new()
var _white: ImageTexture
var _pool: Array[Sprite2D] = []
var _used := 0
var _static_masks := {}  # Index in level.lights → ImageTexture (oder null ohne Verdeckung)
var _player_key := ""
var _player_mask_a: ImageTexture
var _player_mask_b: ImageTexture
var _rng := RandomNumberGenerator.new()
var _effects: Effects
var _entities: EntityLayer
var _level: Level
var _view_size := Vector2(640, 360)


func _init(effects: Effects, entities: EntityLayer) -> void:
	_effects = effects
	_entities = entities
	transparent_bg = false
	render_target_update_mode = SubViewport.UPDATE_ALWAYS
	_rng.randomize()
	var img := Image.create(1, 1, false, Image.FORMAT_RGBA8)
	img.fill(Color.WHITE)
	_white = ImageTexture.create_from_image(img)
	add_child(_ambient)
	add_child(_lights_root)
	var add := CanvasItemMaterial.new()
	add.blend_mode = CanvasItemMaterial.BLEND_MODE_ADD
	_flash.material = add
	_flash.visible = false
	add_child(_flash)


func ambient_for(biome: String) -> Color:
	return AMBIENT.get(biome, AMBIENT["ruinen"])


func configure(vw: int, vh: int) -> void:
	_view_size = Vector2(vw, vh)
	size = Vector2i(vw, vh)
	_ambient.size = Vector2(vw, vh)
	_flash.size = Vector2(vw, vh)


func set_level(level: Level) -> void:
	_level = level
	_ambient.color = ambient_for(level.biome)
	_static_masks.clear()
	_player_key = ""


## Setzt die Lichter dieses Bildes. `cam` = Kameraursprung in Weltpixeln, `player_view` = animierter Spieler (Stirnlampe folgt ihm).
func update(cam: Vector2, player_view: ActorView) -> void:
	var level := _level
	var effects := _effects
	var time := effects.time
	var player := player_view.actor
	var player_pos := Vector2(player_view.px, player_view.py)
	var vw := _view_size.x
	var vh := _view_size.y
	_lights_root.position = -cam
	_used = 0
	# Statische Lichter
	var x0 := cam.x / TILE - 12
	var y0 := cam.y / TILE - 12
	var x1 := (cam.x + vw) / TILE + 12
	var y1 := (cam.y + vh) / TILE + 12
	for i in level.lights.size():
		var l: Dictionary = level.lights[i]
		if l["x"] < x0 or l["x"] > x1 or l["y"] < y0 or l["y"] > y1 or not level.is_explored_at(l["x"], l["y"]):
			continue
		var fl := 1.0
		var flicker: float = l.get("flicker", 0.0)
		if flicker > 0.0:
			fl = 1.0 - flicker * (0.5 + 0.5 * sin(time * 9.0 + l["x"] * 3.1 + l["y"] * 1.7) * sin(time * 5.3 + l["x"])) - flicker * 0.3 * _rng.randf()
		var r := ceili(l["r"])
		var mask: ImageTexture = null
		if not l.get("noOcclude", false):
			if not _static_masks.has(i):
				_static_masks[i] = build_mask(level, l["x"], l["y"], r)
			mask = _static_masks[i]
		_add(Vector2((l["x"] + 0.5) * TILE, (l["y"] + 0.5) * TILE), r, Color(l["color"]), l["intensity"] * fl, mask)
	# Spieler (Stirnlampe), folgt der animierten Position
	var key := "%d,%d,%s" % [player.x, player.y, level.id]
	if key != _player_key:
		_player_key = key
		_player_mask_a = build_mask(level, player.x, player.y, 9)
		_player_mask_b = build_mask(level, player.x, player.y, 4)
	var pc := player_pos + Vector2(TILE / 2.0, TILE / 2.0)
	_add(pc, 9, Color("#fff0dc"), 0.66, _player_mask_a)
	_add(pc, 4, Color("#ffe0b0"), 0.36, _player_mask_b)
	for f: Dictionary in effects.flash_lights:
		_add(Vector2(f["px"], f["py"]), f["r"], f["color"], f["intensity"] * (1.0 - f["t"] / f["life"]), null)
	for pr: Dictionary in effects.projectiles:
		var k := minf(1.0, pr["t"] / pr["dur"])
		if pr["kind"] == "zap" or pr["kind"] == "plasma" or pr["kind"] == "bullet":
			var col := Color("#ff5a3a") if pr["kind"] == "plasma" else (Color("#3fe0ff") if pr["kind"] == "zap" else Color("#ffd070"))
			_add(Vector2(pr["fx"] + (pr["tx"] - pr["fx"]) * k, pr["fy"] + (pr["ty"] - pr["fy"]) * k), 3, col, 0.7, null)
	for a in level.actors:
		if a.kind != "enemy" or not a.alive or not level.is_visible_at(a.x, a.y):
			continue
		var v := _entities.find_view(a)
		if v != null:
			_add(Vector2(v.px, v.py) + Vector2(16, 14), 2, Color("#ff3a2a") if a.robot else Color("#6a7a5a"), 0.25 if a.robot else 0.08, null)
	for j in range(_used, _pool.size()):
		_pool[j].visible = false
	var fl2 := maxf(effects.lightning, effects.screen_flash)
	_flash.visible = fl2 > 0.0
	if fl2 > 0.0:
		_flash.color = Color(150.0 / 255.0, 170.0 / 255.0, 1.0, minf(1.0, fl2 * 0.6))


func _add(center: Vector2, r: float, color: Color, intensity: float, mask: Texture2D) -> void:
	if intensity <= 0.0:
		return
	var s: Sprite2D
	if _used < _pool.size():
		s = _pool[_used]
	else:
		s = Sprite2D.new()
		s.texture = _white
		var m := ShaderMaterial.new()
		m.shader = LIGHT_SHADER
		s.material = m
		_lights_root.add_child(s)
		_pool.append(s)
	_used += 1
	s.visible = true
	var side := (2.0 * r + 1.0) * TILE
	s.position = center
	s.scale = Vector2(side, side)
	var mat := s.material as ShaderMaterial
	mat.set_shader_parameter("light_color", color)
	mat.set_shader_parameter("intensity", intensity)
	mat.set_shader_parameter("rad_frac", (r * 16.0 + 6.4) / (r * 16.0 + 8.0))
	mat.set_shader_parameter("use_mask", mask != null)
	if mask != null:
		mat.set_shader_parameter("mask", mask)
		mat.set_shader_parameter("texel", 1.0 / mask.get_width())


## Sichtmaske einer Lichtquelle: (2r+1)² Kacheln, hell wo das Licht hinkommt (Lighting.makeSprite, `occlude`).
static func build_mask(level: Level, lx: int, ly: int, r: int) -> ImageTexture:
	var n := 2 * r + 1
	var lit_set := {}
	GridOps.fov(level, lx, ly, r + 1, func(px: int, py: int) -> void: lit_set[Vector2i(px, py)] = true)
	var data := PackedByteArray()
	data.resize(n * n)
	for dy in range(-r, r + 1):
		for dx in range(-r, r + 1):
			var px := lx + dx
			var py := ly + dy
			var lit := lit_set.has(Vector2i(px, py))
			# Wandfelder am Rand der Sichtfläche mitbeleuchten, damit Wandflächen Licht bekommen
			if not lit and level.in_bounds(px, py) and level.is_opaque(px, py):
				for ax in range(-1, 2):
					for ay in range(-1, 2):
						if lit_set.has(Vector2i(px + ax, py + ay)) and not level.is_opaque(px + ax, py + ay):
							lit = true
			if lit:
				data[(dy + r) * n + dx + r] = 255
	return ImageTexture.create_from_image(Image.create_from_data(n, n, false, Image.FORMAT_R8, data))
