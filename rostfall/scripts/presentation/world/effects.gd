class_name Effects
extends RefCounted
## Optischer Zustand der Welt, der keine Spiellogik ist: Partikel, Projektile, Ringe, Zahlen, Sprechblasen, Blitzlichter,
## Kamerawackeln, Treffer-Rot, Blitz. Wird von den Layern nur gelesen und von WorldEvents befüllt.

signal thunder

const TILE := Const.TILE
const ELEM_COLOR := {
	"elektro": [Color("#3fe0ff"), Color("#bff6ff"), Color("#ffffff")],
	"feuer": [Color("#ff6a1a"), Color("#ffb02a"), Color("#ffe08a")],
	"gift": [Color("#6bf0b0"), Color("#a8ffd0")],
	"physisch": [Color("#ffd070"), Color("#ffffff"), Color("#c8b090")],
	"blutung": [Color("#a01818"), Color("#d02a2a")],
}
const FLOAT_LIFE := 1.1
const BARK_LIFE := 2.6

var particles := Particles.new()
var floats: Array = []
var barks: Array = []
var projectiles: Array = []
var rings: Array = []
var flash_lights: Array = []
var hit_delay := {}  # "angreifer:ziel" → Sekunden bis zum Treffer
var shake := 0.0
var hurt_flash := 0.0
var lightning := 0.0
var screen_flash := 0.0
var time := 0.0
## Gebiet mit Regen (vom WorldView gesetzt). Zeichnen und Auslösen fragen `raining()`, das die Option „Weniger Effekte“ einrechnet.
var rain_enabled := false
## „Weniger Effekte“: kein Wackeln, keine Blitze, kein Regen, halb so viele Partikel (Treffer-Rot bleibt als Rückmeldung).
var reduced := false:
	set(value):
		reduced = value
		particles.reduced = value

var _rng := RandomNumberGenerator.new()
var _timers: Array = []  # [{t, fn}]


func _init() -> void:
	_rng.randomize()


func seed_visual(s: int) -> void:
	_rng.seed = s
	particles.seed_visual(s + 1)


func rand() -> float:
	return _rng.randf()


func reset() -> void:
	particles.clear()
	floats.clear()
	barks.clear()
	projectiles.clear()
	rings.clear()
	flash_lights.clear()
	hit_delay.clear()
	_timers.clear()


## Führt `fn` nach `delay` Sekunden aus (JS: setTimeout). Bei delay ≤ 0 sofort.
func after(delay: float, fn: Callable) -> void:
	if delay <= 0.0:
		fn.call()
	else:
		_timers.append({"t": delay, "fn": fn})


func add_float(tx: int, ty: int, text: String, color: Color = Color.WHITE, delay: float = 0.0, big: bool = false) -> void:
	var same := 0
	for f in floats:
		if absi(f["tx"] - tx) < 1 and absi(f["ty"] - ty) < 1 and f["t"] < 0.5:
			same += 1
	floats.append({"tx": tx, "ty": ty, "text": text, "color": color, "t": -delay, "life": FLOAT_LIFE, "big": big, "off": same * 9})


func add_bark(actor: Actor, text: String) -> void:
	barks.append({"actor": actor, "text": text, "t": 0.0, "life": BARK_LIFE})


func add_projectile(kind: String, fx: float, fy: float, tx: float, ty: float, dur: float, element: String = "") -> void:
	projectiles.append({"kind": kind, "fx": fx, "fy": fy, "tx": tx, "ty": ty, "t": 0.0, "dur": dur, "element": element})


func add_ring(x: float, y: float, dur: float, r: float, color: Color, start: float = 0.0, thin: bool = false) -> void:
	rings.append({"x": x, "y": y, "t": start, "dur": dur, "r": r, "color": color, "thin": thin})


func flash_light(px: float, py: float, color: Color, r: float, intensity: float, life: float) -> void:
	flash_lights.append({"px": px, "py": py, "color": color, "r": r, "intensity": intensity, "t": 0.0, "life": life})


## Regnet es sichtbar? (Gebiet mit Regen und Effekte nicht reduziert.)
func raining() -> bool:
	return rain_enabled and not reduced


func add_shake(amount: float) -> void:
	shake = maxf(shake, amount)


func update(dt: float) -> void:
	time += dt
	_tick_timers(dt)
	for f in floats:
		f["t"] += dt
	floats = floats.filter(func(f: Dictionary) -> bool: return f["t"] < f["life"])
	for b in barks:
		b["t"] += dt
	barks = barks.filter(func(b: Dictionary) -> bool: return b["t"] < b["life"])
	for p in projectiles:
		p["t"] += dt
	projectiles = projectiles.filter(func(p: Dictionary) -> bool: return p["t"] < p["dur"] + 0.12)
	for r in rings:
		r["t"] += dt
	rings = rings.filter(func(r: Dictionary) -> bool: return r["t"] < r["dur"])
	for f in flash_lights:
		f["t"] += dt
	flash_lights = flash_lights.filter(func(f: Dictionary) -> bool: return f["t"] < f["life"])
	particles.update(dt)
	shake = maxf(0.0, shake - dt * 22.0)
	hurt_flash = maxf(0.0, hurt_flash - dt * 2.2)
	if screen_flash > 0.0:
		screen_flash = maxf(0.0, screen_flash - dt * 1.5)
	lightning = maxf(0.0, lightning - dt * 2.5)
	if reduced:
		shake = 0.0
		screen_flash = 0.0
		lightning = 0.0
	if raining() and _rng.randf() < dt * 0.04:
		lightning = 1.0
		if _rng.randf() < 0.5:
			after(0.14, func() -> void: lightning = 0.8)
		thunder.emit()


func _tick_timers(dt: float) -> void:
	if _timers.is_empty():
		return
	var due: Array[Callable] = []
	var keep: Array[Dictionary] = []
	for tm in _timers:
		tm["t"] -= dt
		if tm["t"] <= 0.0:
			due.append(tm["fn"])
		else:
			keep.append(tm)
	_timers = keep
	for fn in due:
		fn.call()


# ------------------------------------------------------------------------- Umgebungspartikel

## Feuer, Rauch, Dampf, Terminalfunken, Staub im Licht und Regentropfen-Ringe (Renderer.ambientParticles).
func ambient(level: Level, cam: Vector2, vw: int, vh: int, dt: float) -> void:
	var rnd := _rng
	for pr in level.props:
		if pr.get("dead", false) or not level.is_visible_at(pr["x"], pr["y"]):
			continue
		var px: float = (pr["x"] + 0.5) * TILE
		var py: float = (pr["y"] + 0.5) * TILE
		var type: String = pr["type"]
		if (type == "tonnenfeuer" or type == "lagerfeuer") and rnd.randf() < dt * 14.0:
			var cols := [Color("#ffb04a"), Color("#ff7a2a"), Color("#ffe08a")]
			particles.add({"x": px + (rnd.randf() - 0.5) * 10, "y": py + 2, "vx": (rnd.randf() - 0.5) * 10, "vy": -30 - rnd.randf() * 24, "life": 0.9 + rnd.randf() * 0.6, "color": cols[int(floor(rnd.randf() * 3))], "glow": true, "g": 0.0, "drag": 0.4})
		if type == "tonnenfeuer" and rnd.randf() < dt * 3.0:
			particles.add({"x": px, "y": py - 6, "vx": 4.0, "vy": -18.0, "life": 1.8, "color": Color("#3a3a44"), "size": 2, "g": 0.0, "drag": 0.2, "shrink": false})
		if type == "rohr" and rnd.randf() < dt * 5.0:
			particles.add({"x": px + 8, "y": py - 4, "vx": (rnd.randf() - 0.5) * 6, "vy": -16.0, "life": 1.2, "color": Color("#c8d0dc"), "size": 2, "g": 0.0, "drag": 0.5})
		if (type == "terminal" or type == "konsole") and rnd.randf() < dt * 0.8:
			particles.add({"x": px + (rnd.randf() - 0.5) * 10, "y": py - 4, "vx": 0.0, "vy": -8.0, "life": 0.4, "color": Color("#3fe0ff"), "glow": true, "g": 0.0})
	if rnd.randf() < dt * 6.0:
		var x := cam.x + rnd.randf() * vw
		var y := cam.y + rnd.randf() * vh
		if level.is_visible_at(floori(x / TILE), floori(y / TILE)):
			particles.add({"x": x, "y": y, "vx": (rnd.randf() - 0.5) * 6, "vy": -3 - rnd.randf() * 4, "life": 2.5, "color": Color("#c8d0e0"), "glow": true, "g": 0.0, "drag": 0.1, "size": 1})
	if raining() and rnd.randf() < dt * 20.0:
		var x2 := cam.x + rnd.randf() * vw
		var y2 := cam.y + rnd.randf() * vh
		var tx := floori(x2 / TILE)
		var ty := floori(y2 / TILE)
		if level.is_visible_at(tx, ty) and not level.is_wall(tx, ty):
			rings.append({"x": x2, "y": y2, "t": 0.0, "dur": 0.4, "r": 4.0, "color": Color("#8ab0d8"), "thin": true})
