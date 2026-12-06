class_name RoomBuilder
extends RefCounted
## Builds a playable room from a drop-in room directory (assets/rooms/<area>/<room>/):
## room.json + PNG layers (+ optional normal maps). Any art source can provide these files –
## the procedural painter, Blender renders, hand-pixelled art – without touching code.
## Format: docs/ART_PIPELINE.md. Node names are snake_case; the layout room scripts rely on is
##   ambient (CanvasModulate), art/<layer>, fx/<effect>, lights/<light>, particles/<name>,
##   markers/<name>, readouts/<name>, hotspots/<id> (HotspotArea + CollisionPolygon2D).

const FORMAT := 1
const STATE_TOGGLE := preload("res://scripts/presentation/rooms/state_toggle.gd")
const LIGHT_FLICKER := preload("res://scripts/presentation/fx/light_flicker.gd")
const FX_DIR := "res://scripts/presentation/fx/%s.gdshader"
const LIGHT_MODES := ["steady", "fire", "fire_soft", "neon", "pulse", "storm", "blink"]

## Particle presets for "particles[].preset".
const PARTICLES := {
	"dust": {"amount": 24, "lifetime": 9.0, "direction": Vector2(0.3, -1), "spread": 180.0, "gravity": Vector2(0, -1.5),
		"velocity": Vector2(1, 3), "scale": Vector2(1, 1), "alpha": 0.45},
	"embers": {"amount": 18, "lifetime": 2.6, "direction": Vector2(0, -1), "spread": 25.0, "gravity": Vector2(0, -12),
		"velocity": Vector2(8, 22), "scale": Vector2(1, 1), "alpha": 1.0},
	"sparks": {"amount": 12, "lifetime": 0.7, "direction": Vector2(0, -1), "spread": 70.0, "gravity": Vector2(0, 90),
		"velocity": Vector2(25, 60), "scale": Vector2(1, 1), "alpha": 1.0},
	"rain": {"amount": 160, "lifetime": 0.9, "direction": Vector2(-0.25, 1), "spread": 2.0, "gravity": Vector2.ZERO,
		"velocity": Vector2(260, 320), "scale": Vector2(1, 1), "alpha": 0.55, "align": true},
	"steam": {"amount": 14, "lifetime": 3.0, "direction": Vector2(0, -1), "spread": 15.0, "gravity": Vector2(0, -4),
		"velocity": Vector2(4, 9), "scale": Vector2(2, 3), "alpha": 0.35},
	"bubbles": {"amount": 10, "lifetime": 2.0, "direction": Vector2(0, -1), "spread": 10.0, "gravity": Vector2(0, -6),
		"velocity": Vector2(3, 8), "scale": Vector2(1, 2), "alpha": 0.8},
	"snow": {"amount": 40, "lifetime": 6.0, "direction": Vector2(0, 1), "spread": 30.0, "gravity": Vector2(0, 4),
		"velocity": Vector2(4, 10), "scale": Vector2(1, 1), "alpha": 0.8},
}

static var _light_texture: Texture2D


static func manifest_path(dir: String) -> String:
	return dir.path_join("room.json")


static func read_manifest(dir: String) -> Dictionary:
	var data: Variant = JSON.parse_string(FileAccess.get_file_as_string(manifest_path(dir)))
	if typeof(data) != TYPE_DICTIONARY:
		push_error("Raum-Manifest unlesbar: %s" % manifest_path(dir))
		return {}
	return data


## Builds the room; returns null if the manifest is missing or broken.
static func build(dir: String) -> RoomView:
	var m := read_manifest(dir)
	if m.is_empty():
		return null
	if int(m.get("format", 0)) > FORMAT:
		push_warning("%s: Manifest-Format %s ist neuer als %d" % [dir, m.get("format"), FORMAT])
	var room: RoomView = (load(m["script"]) as GDScript).new() if m.has("script") else RoomView.new()
	room.scene_id = m.get("scene_id", "")
	room.name = _node_name(room.scene_id.replace(".", "_"))
	room.params = m.get("params", {})
	var ambient := CanvasModulate.new()
	ambient.name = "ambient"
	ambient.color = Color(m.get("ambient", "#ffffff"))
	_add(room, ambient)
	var art := _group(room, "art")
	for layer: Dictionary in m.get("layers", []):
		_add(art, _sprite(dir, layer))
	_build_group(room, "fx", m.get("effects", []), _effect)
	_build_group(room, "lights", m.get("lights", []), _light)
	_build_group(room, "particles", m.get("particles", []), _particles)
	var markers: Dictionary = m.get("markers", {})
	if not markers.is_empty():
		var group := _group(room, "markers")
		for marker_name: String in markers:
			var mk := Marker2D.new()
			mk.name = _node_name(marker_name)
			mk.position = _vec(markers[marker_name])
			_add(group, mk)
	var hotspot_specs: Array = m.get("hotspots", [])
	if not m.get("readouts", []).is_empty():
		var group := _group(room, "readouts")
		for r: Dictionary in m["readouts"]:
			_add(group, _readout(r, hotspot_specs))
	var hotspots := _group(room, "hotspots")
	for h: Dictionary in hotspot_specs:
		_add(hotspots, _hotspot(h))
	return room


static func _build_group(room: Node, group_name: String, specs: Array, make: Callable) -> void:
	if specs.is_empty():
		return
	var group := _group(room, group_name)
	for spec: Dictionary in specs:
		_add(group, make.call(spec))


static func _add(parent: Node, child: Node) -> void:
	parent.add_child(child)
	child.owner = parent.owner if parent.owner else parent


static func _group(room: Node, group_name: String) -> Node2D:
	var n := Node2D.new()
	n.name = group_name
	_add(room, n)
	return n


static func _node_name(raw: String) -> String:
	return raw.to_snake_case()


static func _vec(a: Variant) -> Vector2:
	return Vector2(float(a[0]), float(a[1]))


static func _poly(points: Array) -> PackedVector2Array:
	var out := PackedVector2Array()
	for p in points:
		out.append(_vec(p))
	return out


static func _bounds(points: PackedVector2Array) -> Rect2:
	var bounds := Rect2(points[0], Vector2.ZERO)
	for p in points:
		bounds = bounds.expand(p)
	return bounds


## The "when" condition of a manifest entry: {flag, invert}, or {} when the entry is always shown.
static func _read_when(spec: Dictionary) -> Dictionary:
	var when: Variant = spec.get("when")
	if typeof(when) != TYPE_DICTIONARY or String(when.get("flag", "")).is_empty():
		return {}
	return {"flag": String(when["flag"]), "invert": bool(when.get("invert", false))}


static func _bind_flag(node: Node, spec: Dictionary) -> void:
	var when := _read_when(spec)
	if when.is_empty():
		return
	node.set_script(STATE_TOGGLE)
	node.set("flag", when["flag"])
	node.set("invert", when["invert"])


static func _sprite(dir: String, layer: Dictionary) -> Sprite2D:
	var s := Sprite2D.new()
	s.name = _node_name(layer["name"])
	s.centered = false
	s.position = _vec(layer.get("pos", [0, 0]))
	s.z_index = int(layer.get("z", 0))
	var diffuse := load(dir.path_join(layer["image"])) as Texture2D
	if layer.has("normal") and ResourceLoader.exists(dir.path_join(layer["normal"])):
		var ct := CanvasTexture.new()
		ct.diffuse_texture = diffuse
		ct.normal_texture = load(dir.path_join(layer["normal"]))
		s.texture = ct
	else:
		s.texture = diffuse
	var additive: bool = layer.get("blend", "normal") == "add"
	if bool(layer.get("unshaded", false)) or additive:
		var mat := CanvasItemMaterial.new()
		mat.light_mode = CanvasItemMaterial.LIGHT_MODE_UNSHADED
		if additive:
			mat.blend_mode = CanvasItemMaterial.BLEND_MODE_ADD
		s.material = mat
	_bind_flag(s, layer)
	return s


static func _effect(e: Dictionary) -> CanvasItem:
	var mat := ShaderMaterial.new()
	mat.shader = load(FX_DIR % e["shader"])
	var params: Dictionary = e.get("params", {})
	for key: String in params:
		var v: Variant = params[key]
		if typeof(v) == TYPE_STRING and String(v).begins_with("#"):
			v = Color(v)
		elif typeof(v) == TYPE_ARRAY and v.size() == 2:
			v = _vec(v)
		mat.set_shader_parameter(key, v)
	var node: CanvasItem
	if e.has("polygon"):
		var poly := Polygon2D.new()
		poly.polygon = _poly(e["polygon"])
		var bounds := _bounds(poly.polygon)
		var uv := PackedVector2Array()
		for p in poly.polygon:
			uv.append((p - bounds.position) / bounds.size.max(Vector2.ONE))
		poly.uv = uv
		node = poly
	else:
		var r := ColorRect.new()
		var rect: Array = e.get("rect", [0, 0, 480, 270])
		r.position = Vector2(rect[0], rect[1])
		r.size = Vector2(rect[2], rect[3])
		r.mouse_filter = Control.MOUSE_FILTER_IGNORE
		node = r
	node.name = _node_name(e["name"])
	node.material = mat
	node.z_index = int(e.get("z", 4))
	_bind_flag(node, e)
	return node


static func _light(l: Dictionary) -> PointLight2D:
	if _light_texture == null:
		var g := Gradient.new()
		g.offsets = PackedFloat32Array([0.0, 0.35, 1.0])
		g.colors = PackedColorArray([Color(1, 1, 1), Color(0.55, 0.55, 0.55), Color(0, 0, 0)])
		var t := GradientTexture2D.new()
		t.gradient = g
		t.width = 256
		t.height = 256
		t.fill = GradientTexture2D.FILL_RADIAL
		t.fill_from = Vector2(0.5, 0.5)
		t.fill_to = Vector2(1.0, 0.5)
		_light_texture = t
	var light := PointLight2D.new()
	light.set_script(LIGHT_FLICKER)
	light.name = _node_name(l["name"])
	light.position = _vec(l.get("pos", [0, 0]))
	light.color = Color(l.get("color", "#ffffff"))
	light.energy = float(l.get("energy", 1.0))
	light.texture = _light_texture
	light.texture_scale = float(l.get("scale", 1.0))
	light.height = float(l.get("height", 40.0))
	light.shadow_enabled = bool(l.get("shadow", false))
	var mode: String = l.get("flicker", "steady")
	if not LIGHT_MODES.has(mode):
		push_warning("Unbekannter Lichtmodus „%s“ (%s) – nehme steady" % [mode, l["name"]])
		mode = "steady"
	light.set("mode", mode)
	var when := _read_when(l)
	if not when.is_empty():
		light.set("flag", when["flag"])
		light.set("invert", when["invert"])
	return light


static func _particles(p: Dictionary) -> CPUParticles2D:
	var preset_name: String = p.get("preset", "dust")
	if not PARTICLES.has(preset_name):
		push_warning("Unbekanntes Partikel-Preset „%s“ (%s) – nehme dust" % [preset_name, p["name"]])
		preset_name = "dust"
	var preset: Dictionary = PARTICLES[preset_name]
	var rect: Array = p.get("rect", [0, 0, 480, 270])
	var c := CPUParticles2D.new()
	c.name = _node_name(p["name"])
	c.z_index = int(p.get("z", 5))
	c.position = Vector2(rect[0] + rect[2] / 2.0, rect[1] + rect[3] / 2.0)
	c.amount = int(p["amount"]) if p.get("amount") != null else preset["amount"]
	c.lifetime = preset["lifetime"]
	c.preprocess = preset["lifetime"]
	c.emission_shape = CPUParticles2D.EMISSION_SHAPE_RECTANGLE
	c.emission_rect_extents = Vector2(rect[2] / 2.0, rect[3] / 2.0)
	c.direction = preset["direction"]
	c.spread = preset["spread"]
	c.gravity = preset["gravity"]
	c.initial_velocity_min = preset["velocity"].x
	c.initial_velocity_max = preset["velocity"].y
	c.scale_amount_min = preset["scale"].x
	c.scale_amount_max = preset["scale"].y
	var col := Color(p.get("color", "#ffffff"))
	col.a = preset["alpha"]
	c.color = col
	c.particle_flag_align_y = preset.get("align", false)
	_bind_flag(c, p)
	return c


static func _readout(r: Dictionary, hotspot_specs: Array) -> Control:
	var size := _vec(r.get("size", [18, 18]))
	var pos := _vec(r.get("pos", [0, 0]))
	var at: String = r.get("at_hotspot", "")
	for h: Dictionary in hotspot_specs:
		if h["id"] == at:
			pos = _bounds(_poly(h["polygon"])).get_center() - size / 2.0
	var box := ColorRect.new()
	box.name = _node_name(r["name"])
	box.color = Color(r.get("background", "#00000000"))
	box.position = pos.round()
	box.size = size
	box.z_index = int(r.get("z", 9))
	box.mouse_filter = Control.MOUSE_FILTER_IGNORE
	var label := PixelUI.label("", PixelUI.FONT_BOLD, Color(r.get("color", "#ffffff")))
	label.set_script(preload("res://scripts/presentation/rooms/value_readout.gd"))
	label.name = "text"
	label.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	label.vertical_alignment = VERTICAL_ALIGNMENT_CENTER
	label.size = size
	label.set("value_key", r["value"])
	label.set("index", int(r.get("index", -1)))
	box.add_child(label)
	return box


static func _hotspot(h: Dictionary) -> HotspotArea:
	var area := HotspotArea.new()
	area.name = h["id"]  # ids come from the game logic and are kept verbatim
	area.hotspot_id = h["id"]
	area.input_pickable = false
	area.monitoring = false
	area.monitorable = false
	var shape := CollisionPolygon2D.new()
	shape.name = "shape"
	shape.polygon = _poly(h["polygon"])
	area.add_child(shape)
	var linked: Array[NodePath] = []
	for layer_name: String in h.get("art", []):
		linked.append(NodePath("../../art/%s" % _node_name(layer_name)))
	area.linked_art = linked
	return area
