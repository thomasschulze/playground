class_name EffectsSystem
extends RefCounted
## Partikel und Effekte im Weltpixel-Raum (Port von gfx/effects/EffectsSystem.js): Explosionen, Rauch, Feuer, Funken,
## Trümmer, Staub, Leuchtspuren, Mündungsfeuer, Druckringe, schwebender Text und dauerhafte Brandflecken.
## Zufall: eigener LCG (nur Optik, nie die Sim).

const MAX_PARTICLES := 1600
## „Keine eigene Farbe“ für `sparks`.
const NO_COLOR := Color.TRANSPARENT


class Particle extends RefCounted:
	var kind: StringName
	var x: float = 0.0
	var y: float = 0.0
	var z: float = 0.0
	var vx: float = 0.0
	var vy: float = 0.0
	var vz: float = 0.0
	var moving := false
	var age: float = 0.0
	var life: float = 1.0
	var frames: Array[AtlasFrame] = []
	var sprite: AtlasFrame
	var sprite2: AtlasFrame
	var color := Color.WHITE
	var has_color := false
	var x1: float = 0.0
	var y1: float = 0.0
	var angle: float = 0.0
	var size: int = 1
	var radius: float = 0.0
	var text := ""
	## Nur für `text`-Partikel: einmal beim Erzeugen gebauter Textstil (Farbe, mittig, schwarzer Schatten).
	var text_style: TextStyle
	var owner: int = -1


var sprites: SpriteBank
var font: PixelFont
var decals: DecalLayer
var particles: Array[Particle] = []
var time := 0.0
## `(px: float, py: float) -> bool`: darf an Weltpixel (x, y) ein Brandfleck liegen? (nicht auf Flüssigkeit)
var _can_decal: Callable
var _seed := 1
var _recent_booms: Array[Dictionary] = []
var _fire: Array[Color] = []
var _fire_hex: Array = GfxPalette.RAMPS["fire"]


## `decal_layer`: Brandflecken-Ebene (null = keine Brandflecken); `can_decal`: `(px, py) -> bool`, ob dort einer liegen darf
## (ohne Angabe überall).
func _init(sprite_bank: SpriteBank, pixel_font: PixelFont, decal_layer: DecalLayer = null, can_decal: Callable = Callable()) -> void:
	sprites = sprite_bank
	font = pixel_font
	decals = decal_layer
	_can_decal = can_decal
	for hex: String in _fire_hex:
		_fire.append(Color(hex))


func _decal_allowed(px: float, py: float) -> bool:
	return not _can_decal.is_valid() or bool(_can_decal.call(px, py))


func _rand() -> float:
	_seed = (_seed * 1664525 + 1013904223) & 0xFFFFFFFF
	return float(_seed) / 4294967296.0


func _add(p: Particle) -> Particle:
	if particles.size() >= MAX_PARTICLES:
		particles.pop_front()
	p.age = 0.0
	particles.append(p)
	return p


func _new(kind: StringName, x: float, y: float, z: float, life: float) -> Particle:
	var p := Particle.new()
	p.kind = kind
	p.x = x
	p.y = y
	p.z = z
	p.life = life
	return p


# ------------------------------------------------------------ Erzeuger (Weltpixel)

func explosion(x: float, y: float, size: int = 2) -> void:
	var now := time
	_recent_booms = _recent_booms.filter(func(b: Dictionary) -> bool: return now - float(b["t"]) < 0.12)
	for b in _recent_booms:
		if absf(float(b["x"]) - x) < 10.0 and absf(float(b["y"]) - y) < 10.0 and int(b["size"]) >= size:
			return
	_recent_booms.append({ "x": x, "y": y, "size": size, "t": now })
	var frames := sprites.explosion(size)
	var p := _new(&"boom", x, y, 0.0, float(frames.size()) * 0.055)
	p.frames = frames
	_add(p)
	for i in size * 4:
		debris(x, y, 1)
	for i in size * 2:
		smoke(x + (_rand() - 0.5) * size * 6.0, y + (_rand() - 0.5) * size * 4.0, 2 + size, 1.2 + size * 0.4)
	sparks(x, y, 3 + size * 3)
	if size >= 2:
		scorch(x, y, 3 + size * 2)
	if size >= 3:
		ring(x, y, size * 7.0, Color("#ffd890"))


func smoke(x: float, y: float, r: float = 3.0, life: float = 1.6, tone: SpriteBank.SmokeTone = SpriteBank.SmokeTone.SMOKE, rise: float = 9.0) -> void:
	var rr := clampi(GfxMath.js_round(r), 2, 9)
	var p := _new(&"smoke", x, y, 0.0, life * (0.8 + _rand() * 0.4))
	p.moving = true
	p.vx = (_rand() - 0.4) * 5.0
	p.vy = (_rand() - 0.5) * 3.0
	p.vz = rise * (0.6 + _rand() * 0.6)
	p.sprite = sprites.smoke(rr, tone)
	p.sprite2 = sprites.smoke(mini(9, rr + 2), tone)
	_add(p)


func fire(x: float, y: float, z: float = 0.0) -> void:
	var p := _new(&"fire", x + (_rand() - 0.5) * 4.0, y, z, 0.35 + _rand() * 0.3)
	p.moving = true
	p.vx = (_rand() - 0.5) * 6.0
	p.vz = 14.0 + _rand() * 12.0
	_add(p)


## `color` mit Alpha 0 (`NO_COLOR`) = Standardfarbe aus der Feuerrampe.
func sparks(x: float, y: float, n: int = 6, color: Color = NO_COLOR) -> void:
	for i in n:
		var a := _rand() * TAU
		var sp := 20.0 + _rand() * 50.0
		var p := _new(&"spark", x, y, 2.0, 0.25 + _rand() * 0.35)
		p.moving = true
		p.vx = cos(a) * sp
		p.vy = sin(a) * sp * 0.7
		p.vz = 20.0 + _rand() * 40.0
		if color.a > 0.0:
			p.color = color
			p.has_color = true
		_add(p)


func debris(x: float, y: float, n: int = 4) -> void:
	for i in n:
		var a := _rand() * TAU
		var sp := 15.0 + _rand() * 45.0
		var p := _new(&"debris", x, y, 3.0, 0.8 + _rand() * 0.6)
		p.moving = true
		p.vx = cos(a) * sp
		p.vy = sin(a) * sp * 0.7
		p.vz = 30.0 + _rand() * 50.0
		p.color = Color("#2a2f39") if _rand() < 0.5 else Color("#555c67")
		_add(p)


## Staubwolke in der Biomfarbe mit Radius `r` (Sprite-Radius 1..10).
func dust(x: float, y: float, r: int = 3) -> void:
	var p := _new(&"smoke", x + (_rand() - 0.5) * 6.0, y + (_rand() - 0.5) * 4.0, 0.0, 0.7 + _rand() * 0.5)
	p.moving = true
	p.vx = (_rand() - 0.5) * 8.0
	p.vy = (_rand() - 0.5) * 4.0
	p.vz = 3.0
	p.sprite = sprites.smoke(r, SpriteBank.SmokeTone.DUST)
	p.sprite2 = sprites.smoke(r + 1, SpriteBank.SmokeTone.DUST)
	_add(p)


func tracer(x0: float, y0: float, x1: float, y1: float, color: Color = Color("#ffe890")) -> void:
	var p := _new(&"tracer", x0, y0, 0.0, 0.07)
	p.x1 = x1
	p.y1 = y1
	p.color = color
	_add(p)
	var s := _new(&"spark", x1, y1, 1.0, 0.15)
	s.moving = true
	s.vx = (_rand() - 0.5) * 30.0
	s.vy = (_rand() - 0.5) * 20.0
	s.vz = 25.0
	s.color = Color("#fff2b0")
	s.has_color = true
	_add(s)
	if _rand() < 0.5:
		dust(x1, y1, 2)


func muzzle(x: float, y: float, angle: float, size: int = 1) -> void:
	var p := _new(&"muzzle", x, y, 0.0, 0.08)
	p.angle = angle
	p.size = size
	_add(p)


func ring(x: float, y: float, radius: float, color: Color) -> void:
	var p := _new(&"ring", x, y, 0.0, 0.4)
	p.radius = radius
	p.color = color
	_add(p)


func plasma_burst(x: float, y: float) -> void:
	ring(x, y, 14.0, Color("#ff6ec4"))
	sparks(x, y, 10, Color("#ffc4ea"))
	var p := _new(&"boom", x, y, 0.0, 0.3)
	p.frames = sprites.explosion(1)
	_add(p)


## Schwebender Text; `owner` = nur für diesen Spieler sichtbar (-1 = für alle).
func text(x: float, y: float, message: String, color: Color = Color("#6ee26a"), owner: int = -1) -> void:
	var p := _new(&"text", x, y, 0.0, 1.3)
	p.moving = true
	p.vz = 14.0
	p.text = message
	p.color = color
	p.text_style = TextStyle.new(color, HORIZONTAL_ALIGNMENT_CENTER, Color.BLACK)
	p.owner = owner
	_add(p)


## Dauerhafter Brandfleck auf dem Gelände.
func scorch(x: float, y: float, r: float) -> void:
	if decals == null or not _decal_allowed(x, y):
		return
	var rr := clampi(GfxMath.js_round(r), 3, 12)
	decals.blit(sprites.scorch(rr, int(floorf(GfxMath.hash2(int(x), int(y), 3) * 4.0))), x, y)


## Dauerhafte Trümmer über einem zerstörten Grundriss.
func rubble(x: float, y: float, w: float, h: float) -> void:
	if decals == null:
		return
	var n := int(float(w * h) / 40.0)
	var colors := [Color("#2a2a2d"), Color("#504f50"), Color("#161616")]
	for i in n:
		var px := x + GfxMath.hash2(i, int(x), 9) * w
		var py := y + GfxMath.hash2(i, int(y), 10) * h
		if not _decal_allowed(px, py):
			continue
		decals.fill_rect(Rect2i(GfxMath.js_round(px), GfxMath.js_round(py), 2 + (i % 2), 1 + (1 if i % 3 == 0 else 0)), colors[i % 3])
	scorch(x + w / 2.0, y + h / 2.0, minf(12.0, maxf(w, h) / 2.0))


# ------------------------------------------------------------ Simulation

func update(dt: float) -> void:
	time += dt
	var j := 0
	for i in particles.size():
		var p := particles[i]
		p.age += dt
		if p.age >= p.life:
			continue
		if p.moving:
			p.x += p.vx * dt
			p.y += p.vy * dt
			p.z += p.vz * dt
			if p.kind == &"debris" or p.kind == &"spark":
				p.vz -= 160.0 * dt
				if p.z < 0.0:
					p.z = 0.0
					p.vz *= -0.35
					p.vx *= 0.6
					p.vy *= 0.6
			elif p.kind == &"smoke":
				p.vx += 2.5 * dt
		particles[j] = p
		j += 1
	particles.resize(j)
	if decals != null:
		decals.update(dt)


# ------------------------------------------------------------ Zeichnen

static func _quant_alpha(a: float) -> float:
	return clampf(roundf(a * 4.0) / 4.0, 0.0, 1.0)


## Zeichnet alle Partikel im Ausschnitt `view` (Weltpixel); Ursprung des `canvas` = obere linke Ecke des Ausschnitts.
func draw(canvas: CanvasItem, view: Rect2, viewer_player: int = 0) -> void:
	var vx := view.position.x
	var vy := view.position.y
	for p in particles:
		var sx := roundf(p.x - vx)
		var sy := roundf(p.y - vy - p.z)
		if sx < -40.0 or sy < -60.0 or sx > view.size.x + 40.0 or sy > view.size.y + 40.0:
			continue
		var t := p.age / p.life
		match p.kind:
			&"boom":
				var f := mini(p.frames.size() - 1, int(t * float(p.frames.size())))
				p.frames[f].draw(canvas, Vector2(sx, sy))
			&"smoke":
				var spr := p.sprite2 if t > 0.5 else p.sprite
				spr.draw(canvas, Vector2(sx, sy), Color(1, 1, 1, _quant_alpha((1.0 - t) * 0.9)))
			&"fire":
				var small := t < 0.5
				canvas.draw_rect(Rect2(sx, sy, 2 if small else 1, 2 if small else 1), _fire[maxi(1, GfxMath.js_round(7.0 - t * 6.0))])
			&"spark":
				var col := p.color if p.has_color else _fire[maxi(2, GfxMath.js_round(7.0 - t * 5.0))]
				canvas.draw_rect(Rect2(sx, sy, 1, 1), col)
			&"debris":
				canvas.draw_rect(Rect2(sx - 1, sy - 1, 3, 3), Color("#0a0b10"))
				canvas.draw_rect(Rect2(sx, sy, 1, 1), p.color)
			&"tracer":
				draw_pixel_line(canvas, int(sx), int(sy), int(roundf(p.x1 - vx)), int(roundf(p.y1 - vy)), p.color)
			&"muzzle":
				draw_muzzle(canvas, sx, sy, p.angle, p.size)
			&"ring":
				var r := p.radius * (0.3 + t * 0.7)
				var col2 := Color(p.color, _quant_alpha(1.0 - t))
				var steps := maxi(12, GfxMath.js_round(r * 3.0))
				for k in steps:
					var a := float(k) / float(steps) * TAU
					canvas.draw_rect(Rect2(roundf(sx + cos(a) * r), roundf(sy + sin(a) * r * 0.75), 1, 1), col2)
			&"text":
				if p.owner >= 0 and p.owner != viewer_player:
					continue
				font.draw(canvas, p.text, Vector2(sx, sy), p.text_style)
			_:
				pass


## Pixel-Linie (Bresenham).
static func draw_pixel_line(canvas: CanvasItem, x0: int, y0: int, x1: int, y1: int, color: Color) -> void:
	var dx := absi(x1 - x0)
	var dy := -absi(y1 - y0)
	var sx := 1 if x0 < x1 else -1
	var sy := 1 if y0 < y1 else -1
	var err := dx + dy
	var n := 0
	while n < 400:
		n += 1
		canvas.draw_rect(Rect2(x0, y0, 1, 1), color)
		if x0 == x1 and y0 == y1:
			break
		var e2 := 2 * err
		if e2 >= dy:
			err += dy
			x0 += sx
		if e2 <= dx:
			err += dx
			y0 += sy


## Sternförmiges Mündungsfeuer entlang `angle`.
static func draw_muzzle(canvas: CanvasItem, x: float, y: float, angle: float, size: int = 1) -> void:
	var c := cos(angle)
	var s := sin(angle)
	canvas.draw_rect(Rect2(x - 1, y - 1, 3, 3), Color("#fff6c0"))
	for i in range(1, 3 + size):
		canvas.draw_rect(Rect2(roundf(x + c * i), roundf(y + s * i), 1, 1), Color("#ffd050"))
	canvas.draw_rect(Rect2(roundf(x - s * 2.0), roundf(y + c * 2.0), 1, 1), Color("#f08020"))
	canvas.draw_rect(Rect2(roundf(x + s * 2.0), roundf(y - c * 2.0), 1, 1), Color("#f08020"))
	canvas.draw_rect(Rect2(x, y, 1, 1), Color.WHITE)
