class_name PlanetSprite
extends Node2D
## Rotierender Pixel-Planet (Port von `gfx.planet`). Zeichnet ein Quadrat mit dem Planeten-Shader; `rotation_angle` und
## Größe wirken über Shader-Parameter, es gibt keine gebackenen Planetenbilder. Position = Mittelpunkt des Planeten.
## Erzeugung über `PlanetSprite.create(biome, size, opts)`; `place_at` setzt die linke obere Ecke des Bildes.

const SHADER := preload("res://scripts/gfx/shaders/planet.gdshader")
const BIOME_SEED := { "desert": 11, "ice": 23, "jungle": 37, "moon": 41, "lava": 53, "toxic": 67, "ashen": 79 }
const RAMP_SLOTS := 8

## Durchmesser der Planetenscheibe in Pixeln (nur lesbar).
var diameter: int:
	get:
		return _diameter
	set(_value):
		push_error("PlanetSprite.diameter ist schreibgeschützt")
var rotation_angle: float = 0.0:
	set(v):
		rotation_angle = v
		if _material != null:
			_material.set_shader_parameter("rot", v)

var _diameter := 64
var _material: ShaderMaterial
var _white: Texture2D
var _span := 80


## Kantenlänge des gezeichneten Quadrats (Scheibe plus Atmosphärenrand).
static func span_for(size: int) -> int:
	return size + (ceili(float(size) * 0.08) + 2) * 2


## Rasterung der Drehung wie `gfx.planet` im JS (96 Schritte je Umdrehung).
static func quantize_rotation(rotation: float) -> float:
	var step := GfxMath.js_round(fposmod(rotation, TAU) / TAU * 96.0)
	return float(step) / 96.0 * TAU


## Erzeugt einen fertig eingerichteten Planeten. `opts`: `seed` (int), `clouds` (bool), `atmosphere` (bool).
static func create(biome: String, size: int, opts: Dictionary = {}) -> PlanetSprite:
	var planet := PlanetSprite.new()
	planet._configure(biome, size, opts)
	return planet


## Legt den Planeten so, dass die linke obere Ecke seines Bildes (Scheibe plus Atmosphärenrand, wie `gfx.planet` im JS)
## auf `top_left` liegt, und dreht ihn auf `rotation` (in 96 Schritten gerastert).
func place_at(top_left: Vector2, rotation: float) -> void:
	var span := float(_span)
	position = top_left + Vector2(span, span) / 2.0
	rotation_angle = quantize_rotation(rotation)


func _configure(biome: String, size: int, opts: Dictionary) -> void:
	var key := biome if GfxPalette.BIOME_PALETTES.has(biome) else "desert"
	var pal: Dictionary = GfxPalette.BIOME_PALETTES[key]
	var bio: Dictionary = BiomeDefs.BIOMES[key]
	_diameter = size
	_span = span_for(size)
	var m := ShaderMaterial.new()
	m.shader = SHADER
	m.set_shader_parameter("planet_size", float(size))
	m.set_shader_parameter("pad", float(ceili(float(size) * 0.08) + 2))
	m.set_shader_parameter("rot", rotation_angle)
	m.set_shader_parameter("seed_value", int(opts.get("seed", BIOME_SEED[key])))
	m.set_shader_parameter("biome_kind", 1 if key == "ice" else (2 if key == "moon" else 0))
	m.set_shader_parameter("clouds", bool(opts.get("clouds", key == "jungle" or key == "ice" or key == "toxic")))
	m.set_shader_parameter("atmosphere", bool(opts.get("atmosphere", true)))
	m.set_shader_parameter("glow_liquid", bio["liquid"] == "lava" or bio["liquid"] == "acid")
	m.set_shader_parameter("sky", _rgb(String(pal.get("sky", "#a0c0ff"))))
	var crystal_ramp: Array = GfxPalette.CRYSTAL_RAMPS[bio["resource"]]
	m.set_shader_parameter("crystal", _rgb(String(crystal_ramp[4])))
	for slot in ["ground", "rough", "rock", "mountain", "liquid"]:
		var ramp: Array = pal[slot]
		var packed := PackedVector3Array()
		for i in RAMP_SLOTS:
			packed.append(_rgb(String(ramp[mini(i, ramp.size() - 1)])))
		m.set_shader_parameter(slot, packed)
		m.set_shader_parameter("n_" + slot, ramp.size())
	_material = m
	material = m
	if _white == null:
		var img := Image.create(1, 1, false, Image.FORMAT_RGBA8)
		img.fill(Color.WHITE)
		_white = ImageTexture.create_from_image(img)
	queue_redraw()


func _draw() -> void:
	if _material == null:
		return
	var half := _span / 2
	draw_texture_rect(_white, Rect2(-half, -half, _span, _span), false)


static func _rgb(hex: String) -> Vector3:
	var c := Color(hex)
	return Vector3(c.r, c.g, c.b)
