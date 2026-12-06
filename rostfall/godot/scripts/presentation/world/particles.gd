class_name Particles
extends RefCounted
## Partikelsystem in Weltpixeln (src/render/particles.js). Reine Daten, gezeichnet vom FxLayer (normal) und GlowLayer (leuchtend).
## Der Zufall ist rein optisch und kommt aus einem eigenen RandomNumberGenerator – nie aus dem Spiel-Rng.

const MAX_PARTICLES := 1800
const MAX_PARTICLES_REDUCED := 500

var list: Array = []
## „Weniger Effekte“: nur jedes zweite neue Partikel entsteht (`add` darf also verwerfen), die Obergrenze sinkt. Gehört `Effects.reduced`.
var reduced := false
var _added := 0
var _rng := RandomNumberGenerator.new()


func _init() -> void:
	_rng.randomize()


func seed_visual(s: int) -> void:
	_rng.seed = s


func clear() -> void:
	list.clear()


func count() -> int:
	return list.size()


## Fügt ein Partikel hinzu; fehlende Felder bekommen Standardwerte. Pflicht: x, y.
func add(p: Dictionary) -> void:
	_added += 1
	if reduced and _added % 2 == 0:
		return
	var q := {"vx": 0.0, "vy": 0.0, "g": 0.0, "life": 0.6, "size": 1, "color": Color.WHITE, "glow": false, "drag": 0.0, "shrink": true, "delay": 0.0}
	q.merge(p, true)
	q["max"] = q["life"]
	list.append(q)


## Explosion von n Partikeln. Optionen wie in JS: color (Color oder Array[Color]), glow, speed, up, life, size, angle, spread, jitter, g, drag, delay.
func burst(x: float, y: float, n: int, o: Dictionary = {}) -> void:
	var colors: Variant = o.get("color", Color.WHITE)
	for i in n:
		var a: float = float(o["angle"]) if o.has("angle") else _rng.randf() * TAU
		a += (_rng.randf() - 0.5) * float(o.get("spread", TAU))
		var s: float = float(o.get("speed", 60.0)) * (0.4 + _rng.randf() * 0.8)
		var jit: float = float(o.get("jitter", 4.0))
		var col: Color
		if colors is Array:
			col = colors[_rng.randi() % colors.size()]
		else:
			col = colors
		add({
			"x": x + (_rng.randf() - 0.5) * jit,
			"y": y + (_rng.randf() - 0.5) * jit,
			"vx": cos(a) * s,
			"vy": sin(a) * s - float(o.get("up", 0.0)),
			"g": float(o.get("g", 180.0)),
			"life": float(o.get("life", 0.5)) * (0.6 + _rng.randf() * 0.8),
			"size": int(o["size"]) if o.has("size") else (2 if _rng.randf() < 0.3 else 1),
			"color": col,
			"glow": bool(o.get("glow", false)),
			"drag": float(o.get("drag", 1.5)),
			"delay": float(o.get("delay", 0.0)),
		})


func update(dt: float) -> void:
	var out: Array = []
	for p in list:
		if p["delay"] > 0.0:
			p["delay"] -= dt
			out.append(p)
			continue
		p["life"] -= dt
		if p["life"] <= 0.0:
			continue
		p["vy"] += p["g"] * dt
		var d := maxf(0.0, 1.0 - p["drag"] * dt)
		p["vx"] *= d
		if p["g"] == 0.0:
			p["vy"] *= d
		p["x"] += p["vx"] * dt
		p["y"] += p["vy"] * dt
		out.append(p)
	list = out
	var limit := MAX_PARTICLES_REDUCED if reduced else MAX_PARTICLES
	if list.size() > limit:
		list = list.slice(list.size() - limit)


func pixel_size(p: Dictionary) -> int:
	if not p["shrink"]:
		return int(p["size"])
	var t: float = p["life"] / p["max"]
	return maxi(1, roundi(p["size"] * (0.4 + 0.6 * t)))
