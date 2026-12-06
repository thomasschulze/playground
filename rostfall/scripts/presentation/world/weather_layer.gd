class_name WeatherLayer
extends Node2D
## Regen (additive Striche in Bildschirmkoordinaten, Renderer.drawWeather). Blitz und Gewitter laufen über `Effects.lightning`.

var _enabled := false
var _drops: Array = []  # [{x, y, s}]
var _size := Vector2(640, 360)
var _rng := RandomNumberGenerator.new()
var _dt := 0.0


func _init() -> void:
	_rng.randomize()
	var m := CanvasItemMaterial.new()
	m.blend_mode = CanvasItemMaterial.BLEND_MODE_ADD
	material = m


func configure(vw: int, vh: int) -> void:
	_size = Vector2(vw, vh)
	_drops.clear()
	for i in roundi(vw * vh / 700.0):
		_drops.append({"x": _rng.randf() * vw, "y": _rng.randf() * vh, "s": 0.6 + _rng.randf() * 0.8})


## Regen ein-/ausschalten kommt aus `Effects.raining()` (Gebiet mit Regen und Option „Weniger Effekte“ aus); zeichnet bei Bedarf neu.
func advance(dt: float, raining: bool) -> void:
	_dt = dt
	_enabled = raining
	if _enabled:
		queue_redraw()


func _draw() -> void:
	if not _enabled:
		return
	var wind := 0.28
	var col := Color(150.0 / 255.0, 180.0 / 255.0, 230.0 / 255.0, 0.28)
	for r: Dictionary in _drops:
		r["y"] += (220.0 + r["s"] * 160.0) * _dt
		r["x"] += (220.0 + r["s"] * 160.0) * _dt * wind
		if r["y"] > _size.y + 8:
			r["y"] = -8.0
			r["x"] = _rng.randf() * _size.x
		if r["x"] > _size.x + 8:
			r["x"] = -8.0
		draw_line(Vector2(roundf(r["x"]), roundf(r["y"])), Vector2(roundf(r["x"] - 2.0 * wind * r["s"] * 4.0), roundf(r["y"] - 5.0 * r["s"])), col, 1.0)
