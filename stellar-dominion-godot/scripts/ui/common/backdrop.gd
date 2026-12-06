class_name Backdrop
extends RefCounted
## Animierter Weltraum-Hintergrund (Port von ui/common/Backdrop.js): das gebackene Nebel-Sternenfeld
## (`assets/backdrops/star_<seed>.png`) plus langsam driftende Parallax-Sterne und Funkeln aus Einzelpixeln.

const STAR_COLORS: Array[Color] = [Color("#ffffff"), Color("#cfe0ff"), Color("#ffe2b8"), Color("#9fb8e8")]

var drift: float
var time: float = 0.0

var _base: Texture2D
var _stars: Array[Dictionary] = []


## `seed_value`: eines der gebackenen Sternenfelder (3, 5, 11, 17, 21, 31, 41, 43, 51).
func _init(seed_value: int = 7, drift_speed: float = 4.0, star_count: int = 90) -> void:
	_base = load("res://assets/backdrops/star_%d.png" % seed_value) as Texture2D
	drift = drift_speed
	var s := seed_value * 9301 + 49297
	for i in star_count:
		var star := {}
		s = (s * 9301 + 49297) % 233280
		star["x"] = float(s) / 233280.0 * Layout.SCREEN_W
		s = (s * 9301 + 49297) % 233280
		star["y"] = float(s) / 233280.0 * Layout.SCREEN_H
		s = (s * 9301 + 49297) % 233280
		star["depth"] = 0.2 + float(s) / 233280.0 * 0.8
		s = (s * 9301 + 49297) % 233280
		star["color"] = STAR_COLORS[floori(float(s) / 233280.0 * STAR_COLORS.size())]
		s = (s * 9301 + 49297) % 233280
		star["phase"] = float(s) / 233280.0 * 10.0
		_stars.append(star)


func update(dt: float) -> void:
	time += dt
	for st in _stars:
		var x: float = float(st["x"]) - drift * float(st["depth"]) * dt
		if x < 0.0:
			x += Layout.SCREEN_W
		st["x"] = x


func draw(canvas: CanvasItem) -> void:
	if _base != null:
		canvas.draw_texture(_base, Vector2.ZERO)
	for st in _stars:
		var tw := sin(time * 2.2 + float(st["phase"]))
		if tw < -0.85:
			continue
		var depth: float = st["depth"]
		var base_color: Color = st["color"]
		var alpha := 0.35 + depth * 0.65
		var x := floorf(float(st["x"]))
		var y := floorf(float(st["y"]))
		canvas.draw_rect(Rect2(x, y, 1, 1), Color(base_color, alpha))
		if depth > 0.93 and tw > 0.6:
			var glow := Color(base_color, alpha * 0.5)
			canvas.draw_rect(Rect2(x - 1, y, 3, 1), glow)
			canvas.draw_rect(Rect2(x, y - 1, 1, 3), glow)
