class_name FogLayer
extends RefCounted
## Bereitet den Kriegsnebel eines Spielers für den Fog-Shader auf: pro Gitterecke die Summe der vier angrenzenden
## Feldzustände (0 unerkundet, 1 erkundet, 2 sichtbar). Neu berechnet nur, wenn sich `fog.version` ändert.

var material: ShaderMaterial
var _w: int
var _h: int
var _image: Image
var _texture: ImageTexture
var _fog_ref: FogState
var _version := -1


func _init(map: GameMap) -> void:
	_w = map.w
	_h = map.h
	_image = Image.create(_w + 1, _h + 1, false, Image.FORMAT_R8)
	_texture = ImageTexture.create_from_image(_image)
	material = ShaderMaterial.new()
	material.shader = load("res://scripts/gfx/world/shaders/fog.gdshader") as Shader
	material.set_shader_parameter("corners", _texture)
	material.set_shader_parameter("map_tiles", Vector2i(_w, _h))


func _state(fog: FogState, x: int, y: int) -> int:
	var cx := clampi(x, 0, _w - 1)
	var cy := clampi(y, 0, _h - 1)
	var i := cy * _w + cx
	return 2 if fog.visible[i] != 0 else (1 if fog.explored[i] != 0 else 0)


## Aktualisiert die Eckentextur, wenn sich der Nebel geändert hat; `null` = kein Nebel (nichts zeichnen).
func refresh(fog: FogState) -> void:
	if fog == null or (fog == _fog_ref and fog.version == _version):
		return
	_fog_ref = fog
	_version = fog.version
	var data := PackedByteArray()
	data.resize((_w + 1) * (_h + 1))
	var stride := _w + 1
	for cy in _h + 1:
		for cx in _w + 1:
			data[cy * stride + cx] = _state(fog, cx - 1, cy - 1) + _state(fog, cx, cy - 1) + _state(fog, cx - 1, cy) + _state(fog, cx, cy)
	_image.set_data(_w + 1, _h + 1, false, Image.FORMAT_R8, data)
	_texture.update(_image)


func set_view_origin(origin: Vector2) -> void:
	material.set_shader_parameter("view_origin", origin)
