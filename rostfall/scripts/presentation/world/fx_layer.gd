class_name FxLayer
extends Node2D
## Partikel (alle, als 1–2-px-Rechtecke) und Geschosse (Kugel, Bolzen, Granate) – vor der Beleuchtung gezeichnet.
## Additive Anteile (Blitze, Leuchtpartikel, Ringe) übernimmt der GlowLayer.

var _effects: Effects


func _init(effects: Effects) -> void:
	_effects = effects


func _process(_dt: float) -> void:
	queue_redraw()


func _draw() -> void:
	var fx := _effects
	for p: Dictionary in fx.particles.list:
		if p["delay"] > 0.0:
			continue
		var t: float = p["life"] / p["max"]
		var s := fx.particles.pixel_size(p)
		var c: Color = p["color"]
		draw_rect(Rect2(roundf(p["x"]), roundf(p["y"]), s, s), Color(c, minf(1.0, t * 1.6)))
	for pr: Dictionary in fx.projectiles:
		_draw_projectile(pr)


func _draw_projectile(pr: Dictionary) -> void:
	var k := minf(1.0, pr["t"] / pr["dur"])
	var cx: float = pr["fx"] + (pr["tx"] - pr["fx"]) * k
	var cy: float = pr["fy"] + (pr["ty"] - pr["fy"]) * k
	match pr["kind"]:
		"bullet":
			var k0 := maxf(0.0, k - 0.25)
			var bx: float = pr["fx"] + (pr["tx"] - pr["fx"]) * k0
			var by: float = pr["fy"] + (pr["ty"] - pr["fy"]) * k0
			draw_line(Vector2(bx, by), Vector2(cx, cy), Color("#fff4c0"), 1.0)
			draw_rect(Rect2(roundf(cx - 1), roundf(cy - 1), 2, 2), Color("#ffd070"))
		"bolt":
			var ang := atan2(pr["ty"] - pr["fy"], pr["tx"] - pr["fx"])
			draw_set_transform(Vector2(cx, cy), ang, Vector2.ONE)
			draw_rect(Rect2(-6, -0.5, 8, 1), Color("#c8b090"))
			draw_rect(Rect2(2, -1, 2, 2), Color("#e8eef6"))
			draw_set_transform(Vector2.ZERO, 0.0, Vector2.ONE)
		"grenade":
			var arc := sin(k * PI) * 18.0
			draw_rect(Rect2(roundf(cx - 2), roundf(cy - 2 - arc), 4, 4), Color("#4a5a40"))
			draw_rect(Rect2(roundf(cx), roundf(cy - 3 - arc), 1, 1), Color("#ffd24a"))
