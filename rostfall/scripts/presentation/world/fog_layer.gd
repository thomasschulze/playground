class_name FogLayer
extends ColorRect
## Sichtnebel: unerkundet schwarz, erkundet aber nicht sichtbar abgedunkelt, sichtbar klar. Die Deckkraft je Kachel wird auf der CPU
## weich nachgeführt (Renderer.update) und als w×h-Textur an `fog.gdshader` gegeben, der linear filtert.

const FOG_SHADER := preload("res://assets/shaders/fog.gdshader")
const EXPLORED_ALPHA := 0.58

var _fog := PackedFloat32Array()
var _data := PackedByteArray()
var _tex: ImageTexture
var _level: Level
var _mat := ShaderMaterial.new()
var _dirty := true


func _init() -> void:
	_mat.shader = FOG_SHADER
	material = _mat
	mouse_filter = Control.MOUSE_FILTER_IGNORE


func set_level(level: Level) -> void:
	_level = level
	_fog.resize(level.w * level.h)
	_fog.fill(1.0)
	_data.resize(level.w * level.h)
	_tex = ImageTexture.create_from_image(Image.create(level.w, level.h, false, Image.FORMAT_R8))
	_mat.set_shader_parameter("fog_tex", _tex)
	_mat.set_shader_parameter("level_px", Vector2(level.w * Const.TILE, level.h * Const.TILE))
	_dirty = true


## Deckkraft eines Feldes (0 = klar, 1 = schwarz) – für Tests.
func alpha_at(x: int, y: int) -> float:
	return _fog[y * _level.w + x]


func update(dt: float, cam: Vector2) -> void:
	var L := _level
	var changed := _dirty
	_dirty = false
	for i in _fog.size():
		var target := 0.0 if L.visible[i] != 0 else (EXPLORED_ALPHA if L.explored[i] != 0 else 1.0)
		var cur := _fog[i]
		if cur != target:
			var d := target - cur
			var s := dt * (7.0 if d < 0.0 else 3.5)
			_fog[i] = target if absf(d) <= s else cur + signf(d) * s
			changed = true
	if changed:
		for i in _fog.size():
			_data[i] = roundi(_fog[i] * 255.0)
		_tex.update(Image.create_from_data(L.w, L.h, false, Image.FORMAT_R8, _data))
	_mat.set_shader_parameter("cam", cam)
