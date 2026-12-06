class_name ActorView
extends Node2D
## Darstellung eines Akteurs (Renderer.viewOf/drawActor in JS): Bewegungs-Queue mit weicher Interpolation, Ausfallschritt beim Angriff,
## Treffer-Blitz, Alert-Symbol, Animationsposen, Schatten, Statusschimmer. Besitzt keine Spiellogik, liest nur den Akteur.

const TILE := Const.TILE
## Dauer eines Schritts; entspricht dem Wiederholtakt der Tastatur (InputController.REPEAT_MS), damit Laufen gleichmäßig gleitet.
const STEP_SECONDS := 0.12
## Folgt ein Schritt innerhalb dieser Zeit auf den vorigen, läuft er linear (kein Abbremsen/Anfahren pro Kachel).
const CHAIN_WINDOW := 0.08
const FLASH_SHADER := preload("res://assets/shaders/flash.gdshader")

var actor: Actor
## Weltpixel der linken oberen Kachelecke (animiert, folgt `actor.x/y` über die Queue).
var px := 0.0
var py := 0.0
var queue: Array = []
var cur: Variant = null
var lunge: Variant = null  # {dx, dy, t, dur, ranged}
var flash := 0.0
var alert := 0.0
var walk := 0.0
var phase := 0.0
## Sprite-Rechteck in Weltpixeln (für Balken, Sprechblasen, Glow).
var drawn := Rect2()
var pose := "idle0"
## Blickrichtung der Darstellung (+1 rechts, −1 links): folgt `actor.facing`, kann beim Angriff vorübergehend abweichen.
var facing := 1

var _atlas: ArtAtlas
var _effects: Effects
var _art: Dictionary
var _body := Sprite2D.new()
var _mat := ShaderMaterial.new()
var _shadow_center := Vector2.ZERO
var _shadow_radii := Vector2(9, 3.2)
var _shield := false
var _last_actor_facing := 1
var _idle := 1.0  # Sekunden seit dem Ende des letzten Schritts


func _init(p_actor: Actor, p_atlas: ArtAtlas, p_effects: Effects) -> void:
	actor = p_actor
	_atlas = p_atlas
	_effects = p_effects
	phase = _effects.rand() * 6.0
	facing = actor.facing
	_last_actor_facing = actor.facing
	px = actor.x * TILE
	py = actor.y * TILE
	_art = _atlas.actor_art(actor)
	_body.centered = false
	_mat.shader = FLASH_SHADER
	_body.material = _mat
	add_child(_body)
	position = Vector2(px + 16, py + 16)


func glow_texture() -> Texture2D:
	return _art["glow"][pose if lunge == null else "attack"]


## Weißer Treffer-Blitz (läuft in `update` ab).
func hit_flash(duration: float = 0.16) -> void:
	flash = duration


## "!"-Symbol über dem Kopf einblenden (läuft in `update` ab).
func show_alert() -> void:
	alert = 1.0


## Blickrichtung zur Seite des Ziels drehen (dx < 0 links, dx > 0 rechts, 0 = unverändert).
func face_toward(dx: int) -> void:
	if dx != 0:
		facing = 1 if dx > 0 else -1


func is_lunging() -> bool:
	return lunge != null


## Weltposition der Sprite-Oberkante (Mitte oben) für Lebensbalken.
func top_center() -> Vector2:
	return Vector2(px + 16, drawn.position.y)


func enqueue_move(from: Vector2i, to: Vector2i, fast: bool) -> void:
	queue.append({"fx": from.x * TILE, "fy": from.y * TILE, "tx": to.x * TILE, "ty": to.y * TILE, "t": 0.0, "dur": 0.09 if fast else STEP_SECONDS})
	if queue.size() > 4:
		queue.pop_front()
		for q in queue:
			q["dur"] = 0.05


func teleport(to: Vector2i) -> void:
	queue.clear()
	cur = null
	px = to.x * TILE
	py = to.y * TILE


func start_lunge(dx: int, dy: int, ranged: bool) -> void:
	lunge = {"dx": dx, "dy": dy, "t": 0.0, "dur": 0.16, "ranged": ranged}


## Pro Frame: Animation fortschreiben, Pose wählen, Knoten positionieren und Sichtbarkeit setzen.
func update(dt: float, time: float, level: Level) -> void:
	var a := actor
	if a.facing != _last_actor_facing:
		_last_actor_facing = a.facing
		facing = a.facing
	if cur == null and not queue.is_empty():
		cur = queue.pop_front()
		cur["linear"] = _idle < CHAIN_WINDOW
	if cur == null:
		_idle += dt
	if cur != null:
		var c: Dictionary = cur
		c["t"] += dt * (1.0 + queue.size() * 0.8)
		var k := minf(1.0, c["t"] / c["dur"])
		var e := k if c.get("linear", false) else k * k * (3.0 - 2.0 * k)
		px = c["fx"] + (c["tx"] - c["fx"]) * e
		py = c["fy"] + (c["ty"] - c["fy"]) * e
		walk += dt
		if k >= 1.0:
			px = c["tx"]
			py = c["ty"]
			cur = null
			_idle = 0.0
	elif queue.is_empty():
		px = a.x * TILE
		py = a.y * TILE
	if lunge != null:
		lunge["t"] += dt
		if lunge["t"] >= lunge["dur"]:
			lunge = null
	if flash > 0.0:
		flash -= dt
	if alert > 0.0:
		alert -= dt
	_apply_visibility(level)
	if not visible:
		return
	_pose_and_layout(time)
	_status_shimmer()
	_mat.set_shader_parameter("flash", minf(1.0, maxf(flash, 0.0) * 7.0))
	queue_redraw()


func _apply_visibility(level: Level) -> void:
	var a := actor
	if not a.alive and a.kind != "player":
		visible = false
		return
	if a.kind == "enemy":
		var tx := roundi(px / TILE)
		var ty := roundi(py / TILE)
		visible = level.is_visible_at(a.x, a.y) or level.is_visible_at(tx, ty)
	elif a.kind == "npc":
		visible = level.is_explored_at(a.x, a.y)
	else:
		visible = true


func _pose_and_layout(time: float) -> void:
	var a := actor
	var moving := cur != null
	if lunge != null and lunge["t"] < lunge["dur"] * 0.8:
		pose = "attack"
	elif moving:
		pose = "walk1" if int(floor(walk * 8.0)) % 2 == 1 else "walk0"
	else:
		pose = "idle1" if int(floor(time * 1.8 + phase)) % 2 == 1 else "idle0"
	var ox := 0.0
	var oy := 0.0
	if lunge != null:
		var k := sin(lunge["t"] / lunge["dur"] * PI)
		var amp := -1.5 if lunge["ranged"] else 7.0
		ox = lunge["dx"] * amp * k
		oy = lunge["dy"] * amp * k * 0.7
	var flying := a.flying or a.sprite == "drone"
	if flying:
		oy -= 6.0 + sin(time * 4.0 + phase) * 2.0
	_art = _atlas.actor_art(actor)  # Ausrüstungswechsel ändert das Aussehen des Helden (gecacht, siehe HeroSprites)
	var dw: int = _art["w"]
	var dh: int = _art["h"]
	var sx := roundf(px + 16 - dw / 2.0 + ox)
	var sy := roundf(py + 33 - dh + oy)
	drawn = Rect2(sx, sy, dw, dh)
	position = Vector2(px + 16, py + 16)
	_body.texture = _art["frames"][pose]
	_body.flip_h = facing < 0
	_body.position = Vector2(sx, sy) - position
	var big := dw > 40
	_shadow_radii = Vector2(16.0 if big else (7.0 if flying else 9.0), 5.0 if big else 3.2)
	_shadow_center = Vector2(ox * 0.4, 12.0)
	_shield = a.has_status("schild")


func _status_shimmer() -> void:
	var a := actor
	if a.statuses.is_empty():
		return
	var p := _effects.particles
	for s: Dictionary in a.statuses:
		match s["id"]:
			"brennen":
				if _effects.rand() < 0.3:
					p.add({"x": px + 16 + (_effects.rand() - 0.5) * 10, "y": py + 18, "vy": -26.0, "life": 0.5, "color": Color("#ff8a2a") if _effects.rand() < 0.5 else Color("#ffd24a"), "glow": true})
			"betaeubt":
				if _effects.rand() < 0.2:
					p.add({"x": px + 16 + cos(_effects.time * 8.0) * 6, "y": py + 4, "life": 0.3, "color": Color("#ffe36b"), "glow": true})
			"virus":
				if _effects.rand() < 0.25:
					p.add({"x": px + 16 + (_effects.rand() - 0.5) * 12, "y": py + 14 + _effects.rand() * 10, "vy": -6.0, "life": 0.5, "color": Color("#6bf0b0"), "glow": true})


func _draw() -> void:
	draw_set_transform(_shadow_center, 0.0, Vector2(1.0, _shadow_radii.y / _shadow_radii.x))
	draw_circle(Vector2.ZERO, _shadow_radii.x, Color(4.0 / 255.0, 6.0 / 255.0, 14.0 / 255.0, 0.42))
	if _shield:
		draw_set_transform(Vector2(0, 1), 0.0, Vector2(1.0, 14.0 / 11.0))
		draw_arc(Vector2.ZERO, 11.0, 0.0, TAU, 28, Color(80.0 / 255.0, 220.0 / 255.0, 1.0, 0.55), 1.0)
	draw_set_transform(Vector2.ZERO, 0.0, Vector2.ONE)
