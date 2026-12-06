class_name LandingScene
extends UiScene
## Landesequenz (überspringbar): Der Planet schwillt im Fenster an, dann stürzt das Landungsschiff in Plasma gehüllt durch
## die Atmosphäre. Endet im Spiel (JS: `LandingScene`). Parameter: `MissionParams`. Eine reine Zuschauerszene ohne Widgets:
## Sie hat ein eigenes Sternenfeld und ihre Zeichenebenen, aber nicht das Menü-Template.

const SPACE_TIME := 1.7
const TOTAL_TIME := 5.2
const SHIP_SCALE := 3.0
const PLANET_SOURCE := 160
## Ebene des Vordergrunds (Beschriftung); das Glühen liegt darüber
const Z_FOREGROUND := 5

## Himmelsbänder (oben → unten) je Biom für die Atmosphärenphase.
const SKY := {
	"desert": ["#2a0e08", "#4a1a0c", "#6e2c12", "#93421a", "#b55e24", "#cf7c34", "#e09a4c", "#ecb76a"],
	"ice": ["#0a1424", "#12233c", "#1c3756", "#2a4e72", "#3f6a90", "#5f8aac", "#86abc8", "#b2cfe2"],
	"jungle": ["#08160e", "#0e2414", "#16361c", "#204a26", "#2e6032", "#457a42", "#629556", "#86ae70"],
	"moon": ["#050608", "#0a0c10", "#111419", "#191d24", "#232831", "#2f3540", "#3e4552", "#525a68"],
	"lava": ["#120404", "#240806", "#3c0e08", "#58160a", "#78200c", "#9a3010", "#c04a16", "#e06a20"],
	"toxic": ["#120a1c", "#1c1030", "#2a1846", "#3a205a", "#4c2a6c", "#5e3a7a", "#704c86", "#86629a"],
	"ashen": ["#0e0606", "#1c0c0a", "#2c1410", "#3e1c16", "#52261c", "#683222", "#80402a", "#9a5236"],
}

var mission: Dictionary
var mission_id: int
var backdrop: Backdrop

var _background: DrawLayerNode
var _foreground: DrawLayerNode
var _sky: Array = []
var _streaks: Array[Dictionary] = []
var _clouds: Array[Dictionary] = []
var _sparks: Array[Dictionary] = []
var _voiced: bool = false
var _done: bool = false
var _rng := RandomNumberGenerator.new()
var _planet_viewport: SubViewport
var _planet_sprite: PlanetSprite
var _glow_layer: DrawLayerNode
## Zittern des Schiffs bei Hitze (ganze Pixel)
var _jitter: Vector2 = Vector2.ZERO


func _init(scene_services: Services, params: Dictionary) -> void:
	super._init(scene_services)
	backdrop = Backdrop.new(31, 30.0, 120)
	_background = DrawLayerNode.new()
	_background.painter = _paint_background_layer
	add_child(_background)
	_foreground = DrawLayerNode.new()
	_foreground.painter = _paint_foreground
	_foreground.z_index = Z_FOREGROUND
	add_child(_foreground)
	mission_id = MissionParams.from_dict(params).mission_id
	mission = services.mission(mission_id)
	_sky = SKY.get(String(mission["biome"]), SKY["desert"])
	for i in 70:
		_streaks.append(_new_streak(true))
	for i in 7:
		_clouds.append({ "x": _rng.randf() * Layout.SCREEN_W, "y": Layout.SCREEN_H + i * 70.0, "w": 60.0 + _rng.randf() * 120.0, "s": 0.6 + _rng.randf() * 0.6 })
	_build_planet_viewport()
	_glow_layer = DrawLayerNode.new()
	_glow_layer.painter = _paint_glow
	_glow_layer.z_index = Z_FOREGROUND + 1
	var glow := CanvasItemMaterial.new()
	glow.blend_mode = CanvasItemMaterial.BLEND_MODE_ADD
	_glow_layer.material = glow
	add_child(_glow_layer)


## Der Planet wird mit 160 px in einem eigenen Viewport gerendert und mit Nearest-Filter vergrößert (klobige Pixel wie im JS).
func _build_planet_viewport() -> void:
	var span := PlanetSprite.span_for(PLANET_SOURCE)
	_planet_viewport = SubViewport.new()
	_planet_viewport.size = Vector2i(span, span)
	_planet_viewport.transparent_bg = true
	_planet_viewport.render_target_update_mode = SubViewport.UPDATE_ALWAYS
	add_child(_planet_viewport)
	_planet_sprite = PlanetSprite.create(String(mission["biome"]), PLANET_SOURCE, PlanetOptions.with_seed(mission_id * 13))
	_planet_sprite.position = Vector2(span, span) / 2.0
	_planet_viewport.add_child(_planet_sprite)


func _new_streak(random_y: bool = false) -> Dictionary:
	return {
		"x": _rng.randf() * Layout.SCREEN_W,
		"y": _rng.randf() * Layout.SCREEN_H if random_y else Layout.SCREEN_H + _rng.randf() * 40.0,
		"len": 6.0 + _rng.randf() * 26.0,
		"v": 420.0 + _rng.randf() * 520.0,
	}


func enter() -> void:
	services.ports.music.stop(1.2)
	services.ports.announcer.play_effect(SfxNames.DROPSHIP_ENGINE, 0.9)


func _finish() -> void:
	if _done:
		return
	_done = true
	services.ports.scenes.go_to(SceneNames.GAME, MissionParams.to_params(mission_id))


func update(dt: float) -> void:
	super.update(dt)
	backdrop.update(dt)
	_background.queue_redraw()
	_foreground.queue_redraw()
	_planet_sprite.rotation_angle = PlanetSprite.quantize_rotation(time * 0.1)
	if time > SPACE_TIME:
		_planet_viewport.render_target_update_mode = SubViewport.UPDATE_DISABLED
		if not _voiced:
			_voiced = true
			services.ports.announcer.announce(VoiceLines.LANDING)
			services.ports.announcer.play_effect(SfxNames.DROPSHIP_ENGINE, 0.7)
		for s in _streaks:
			s["y"] = float(s["y"]) - float(s["v"]) * dt
			if float(s["y"]) + float(s["len"]) < 0.0:
				s.merge(_new_streak(), true)
		for cl in _clouds:
			cl["y"] = float(cl["y"]) - 260.0 * float(cl["s"]) * dt
			if float(cl["y"]) + 40.0 < 0.0:
				cl["y"] = 380.0 + _rng.randf() * 120.0
				cl["x"] = _rng.randf() * Layout.SCREEN_W
		var heat := _heat()
		_jitter = Vector2(roundf((_rng.randf() - 0.5) * 3.0 * heat), roundf((_rng.randf() - 0.5) * 2.0 * heat))
		for i in ceili(6.0 * heat):
			_sparks.append({ "x": 320.0 + (_rng.randf() - 0.5) * 50.0, "y": 214.0 + _rng.randf() * 8.0, "vx": (_rng.randf() - 0.5) * 80.0,
					"vy": -160.0 - _rng.randf() * 220.0, "life": 0.5 + _rng.randf() * 0.4 })
	for p in _sparks:
		p["x"] = float(p["x"]) + float(p["vx"]) * dt
		p["y"] = float(p["y"]) + float(p["vy"]) * dt
		p["life"] = float(p["life"]) - dt
	_sparks = _sparks.filter(func(p: Dictionary) -> bool: return float(p["life"]) > 0.0)
	_glow_layer.queue_redraw()
	if time >= TOTAL_TIME:
		_finish()


## Hitze des Wiedereintritts 0..1 über die Atmosphärenphase.
func _heat() -> float:
	var t := (time - SPACE_TIME) / (TOTAL_TIME - SPACE_TIME)
	var h := t / 0.15 if t < 0.15 else ((1.0 - t) / 0.3 if t > 0.7 else 1.0)
	return clampf(h, 0.0, 1.0)


## Sternenfeld, dann je nach Phase der Weltraum oder die Atmosphäre.
func _paint_background_layer(canvas: CanvasItem) -> void:
	backdrop.draw(canvas)
	if time < SPACE_TIME:
		_paint_space(canvas)
	else:
		_paint_atmosphere(canvas)


func _paint_foreground(canvas: CanvasItem) -> void:
	services.font.draw(canvas, "KLICKEN ZUM ÜBERSPRINGEN", Vector2(632, 348), UiPainter.shadowed("grey").with_align(HORIZONTAL_ALIGNMENT_RIGHT))


func _paint_space(canvas: CanvasItem) -> void:
	var t := time / SPACE_TIME
	var size := 120.0 + t * t * 760.0
	var k := size / PLANET_SOURCE
	var tex := _planet_viewport.get_texture()
	var w := tex.get_width() * k
	var h := tex.get_height() * k
	canvas.draw_texture_rect(tex, Rect2(320.0 - w / 2.0, 190.0 - h / 2.0, w, h), false)
	_draw_ship(canvas, 320.0, 330.0 - t * 150.0, 2.0 - t * 0.8)
	services.font.draw(canvas, "ANFLUG AUF %s" % String(mission["planet"]).to_upper(), Vector2(320, 24), UiPainter.shadowed("amber").with_align(HORIZONTAL_ALIGNMENT_CENTER).with_scale(2))


func _paint_atmosphere(canvas: CanvasItem) -> void:
	var painter := services.painter
	var font := services.font
	var band_h := float(Layout.SCREEN_H) / _sky.size()
	for i in _sky.size():
		canvas.draw_rect(Rect2(0, floorf(i * band_h), Layout.SCREEN_W, ceilf(band_h)), Color(String(_sky[i])))
	for cl in _clouds:
		var cw := float(cl["w"])
		var cx := float(cl["x"])
		var cy := float(cl["y"])
		canvas.draw_rect(Rect2(roundf(cx - cw / 2.0), roundf(cy), roundf(cw), 14), Color(1, 1, 1, 0.08))
		canvas.draw_rect(Rect2(roundf(cx - cw / 3.0), roundf(cy - 6), roundf(cw * 0.66), 26), Color(1, 1, 1, 0.08))
	for s in _streaks:
		canvas.draw_rect(Rect2(roundf(float(s["x"])), roundf(float(s["y"])), 1, roundf(float(s["len"]))), Color(1.0, 240.0 / 255.0, 220.0 / 255.0, 0.35))
	var heat := _heat()
	for p in _sparks:
		var life := float(p["life"])
		var color := Color("#fff4b4") if life > 0.6 else (Color("#f8901e") if life > 0.35 else Color("#a02a06"))
		canvas.draw_rect(Rect2(roundf(float(p["x"])), roundf(float(p["y"])), 1, 3), color)
	_draw_ship(canvas, 320.0 + _jitter.x, 160.0 + _jitter.y, SHIP_SCALE)
	if heat > 0.05:
		var flick := _rng.randf() * 3.0
		for ring: Array in [["#ffffff", 10.0], ["#fff4b4", 16.0], ["#ffcc4a", 22.0], ["#f8901e", 29.0], ["#dc540e", 36.0]]:
			var color := Color(String(ring[0]), heat * 0.85)
			var rr := float(ring[1]) + flick
			var a := -1.2
			while a <= 1.2:
				canvas.draw_rect(Rect2(roundf(320.0 + _jitter.x + sin(a) * rr * 1.6), roundf(214.0 + _jitter.y + cos(a) * rr * 0.55), 2, 2), color)
				a += 0.04
	var k := (time - SPACE_TIME) / (TOTAL_TIME - SPACE_TIME)
	var altitude := maxi(0, GfxMath.js_round(42000.0 * (1.0 - k) * (1.0 - k)))
	painter.panel(canvas, Rect2(8, 8, 186, 40), UiPainter.PanelStyle.DARK)
	font.draw(canvas, "ATMOSPHÄRENEINTRITT" if k < 0.7 else "LANDEANFLUG", Vector2(16, 14), UiPainter.plain("red") if k < 0.7 else UiPainter.plain("green"))
	font.draw(canvas, "HÖHE: %s M" % Frames.format_number(altitude), Vector2(16, 28), UiPainter.plain("amber"))
	font.draw(canvas, String(mission["planet"]).to_upper(), Vector2(632, 14), UiPainter.shadowed("amber").with_align(HORIZONTAL_ALIGNMENT_RIGHT).with_scale(2))
	if k > 0.86:
		canvas.draw_rect(Rect2(0, 0, Layout.SCREEN_W, Layout.SCREEN_H), Color(0, 0, 0, roundf((k - 0.86) / 0.14 * 8.0) / 8.0))


## Landungsschiff mit der Nase nach unten, mit Nearest-Filter vergrößert.
func _draw_ship(canvas: CanvasItem, x: float, y: float, ship_scale: float) -> void:
	var frame := services.sprites.vehicle("dropship", "blue", 4, int(floorf(time * 12.0)) % 2)
	if frame == null:
		return
	canvas.draw_texture_rect(frame.texture, _ship_rect(frame, x, y, ship_scale), false)


func _ship_rect(frame: AtlasFrame, x: float, y: float, ship_scale: float) -> Rect2:
	var size := Vector2(frame.size()) * ship_scale
	return Rect2(roundf(x - frame.ox * ship_scale), roundf(y - frame.oy * ship_scale), roundf(size.x), roundf(size.y))


## Additives Glühen des Schiffs bei Hitze (zweiter Zeichenpass mit Additiv-Mischung).
func _paint_glow(canvas: CanvasItem) -> void:
	if time < SPACE_TIME:
		return
	var heat := _heat()
	if heat <= 0.3:
		return
	var frame := services.sprites.vehicle("dropship", "blue", 4, int(floorf(time * 12.0)) % 2)
	if frame == null:
		return
	canvas.draw_texture_rect(frame.texture, _ship_rect(frame, 320.0 + _jitter.x, 160.0 + _jitter.y, SHIP_SCALE), false, Color(1, 1, 1, (heat - 0.3) * 0.35))


func on_event(ev: UiInputEvent) -> bool:
	var skip_key := ev.kind == UiInputEvent.Kind.KEY_DOWN and (ev.key == KEY_ESCAPE or ev.key == KEY_SPACE or ev.key == KEY_ENTER)
	if (ev.kind == UiInputEvent.Kind.POINTER_DOWN and time > 0.3) or skip_key:
		_finish()
		return true
	return false
