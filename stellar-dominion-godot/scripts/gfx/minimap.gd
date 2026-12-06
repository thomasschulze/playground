class_name Minimap
extends RefCounted
## Radar-Minimap (Port von gfx/world/Minimap.js): Geländefarben, Kristalle, Gebäude und Einheiten als Teampixel,
## Schleier, Kamerarahmen und animiertes Rauschen bei ausgefallenem Radar.

const REFRESH := 0.25

var _world: SimulationApi
var _base: Image
var _image: Image
var _texture: ImageTexture
var _crystal: Color
var _team_px: Dictionary = {}
var _neutral := Color("#d8c8a0")
var _t := REFRESH
var _noise_image: Image
var _noise_texture: ImageTexture
var _noise_seed := 7


func _init(world: SimulationApi, base_colors: Image, crystal_key: String) -> void:
	_world = world
	_base = base_colors
	var map := world.map
	_image = Image.create(map.w, map.h, false, Image.FORMAT_RGBA8)
	_texture = ImageTexture.create_from_image(_image)
	var ramp: Array = GfxPalette.CRYSTAL_RAMPS.get(crystal_key, GfxPalette.CRYSTAL_RAMPS["cyan"])
	_crystal = Color(String(ramp[4]))
	for key: String in GfxPalette.TEAM_RAMPS:
		var r: Array = GfxPalette.TEAM_RAMPS[key]
		_team_px[key] = [Color(String(r[3])), Color(String(r[5]))]


func _team_of(owner: int) -> Array:
	if owner >= 0 and owner < _world.players.size():
		return _team_px.get(_world.players[owner].color, _team_px["yellow"])
	return _team_px["yellow"]


func update(dt: float) -> void:
	_t += dt


func _allied(owner: int, player: int) -> bool:
	if owner == player:
		return true
	if owner < 0 or owner >= _world.players.size():
		return false
	return _world.players[owner].team == _world.players[player].team


## Baut das Bild aus dem Read-Model neu auf.
func refresh(player: int) -> void:
	var map := _world.map
	var fog := _world.players[player].fog if player < _world.players.size() else null
	var n := map.w * map.h
	for i in n:
		var x := i % map.w
		var y := i / map.w
		if fog != null and fog.explored[i] == 0:
			_image.set_pixel(x, y, Color.BLACK)
			continue
		var c := _base.get_pixel(x, y)
		if map.resource[i] > 0:
			c = _crystal
		if fog != null and fog.visible[i] == 0:
			c = Color(float(int(c.r8) >> 1) / 255.0, float(int(c.g8) >> 1) / 255.0, float(int(c.b8) >> 1) / 255.0)
		_image.set_pixel(x, y, c)
	for b in _world.buildings:
		var vis := _allied(b.owner, player) or (fog != null and fog.explored[b.ty * map.w + b.tx] != 0)
		if not vis:
			continue
		var col: Color = _team_of(b.owner)[0]
		for y in range(b.ty, b.ty + b.h):
			for x in range(b.tx, b.tx + b.w):
				_image.set_pixel(x, y, col)
	for u in _world.units:
		var tx := floori(u.x)
		var ty := floori(u.y)
		if tx < 0 or ty < 0 or tx >= map.w or ty >= map.h:
			continue
		var i := ty * map.w + tx
		if not _allied(u.owner, player) and (fog == null or fog.visible[i] == 0 or u.submerged):
			continue
		_image.set_pixel(tx, ty, _neutral if u.owner < 0 else _team_of(u.owner)[1])
	_texture.update(_image)


## Wo das Kartenbild in einem Minimap-Rechteck liegt (gleiche Rechnung wie das Zeichnen).
func layout_for(rect: Rect2) -> Dictionary:
	var map := _world.map
	var scale := minf(rect.size.x / map.w, rect.size.y / map.h)
	var dw := floori(map.w * scale)
	var dh := floori(map.h * scale)
	return {
		"ox": rect.position.x + floorf((rect.size.x - dw) / 2.0),
		"oy": rect.position.y + floorf((rect.size.y - dh) / 2.0),
		"dw": dw, "dh": dh, "scale": scale,
	}


## Zeichnet die Minimap in `rect` (Bildschirmpixel). `view_pixels`: Kamerarechteck in Weltpixeln (leer = kein Rahmen).
func draw(canvas: CanvasItem, rect: Rect2, player: int = 0, view_pixels: Rect2 = Rect2(), radar_on: bool = true) -> void:
	if not radar_on:
		_draw_static(canvas, rect)
		return
	if _t >= REFRESH:
		refresh(player)
		_t = 0.0
	var l := layout_for(rect)
	canvas.draw_rect(rect, Color.BLACK)
	canvas.draw_texture_rect(_texture, Rect2(float(l["ox"]), float(l["oy"]), float(l["dw"]), float(l["dh"])), false)
	if view_pixels.size.x > 0.0:
		var scale: float = l["scale"]
		var rx: float = float(l["ox"]) + roundf(view_pixels.position.x / Const.TILE * scale)
		var ry: float = float(l["oy"]) + roundf(view_pixels.position.y / Const.TILE * scale)
		var rw := maxf(2.0, roundf(view_pixels.size.x / Const.TILE * scale))
		var rh := maxf(2.0, roundf(view_pixels.size.y / Const.TILE * scale))
		canvas.draw_rect(Rect2(rx + 0.5, ry + 0.5, rw - 1.0, rh - 1.0), Color("#f2f4f0"), false, 1.0)


## Bildschirmpunkt → Tile-Koordinaten oder `null` außerhalb des Kartenbilds.
func to_tile(sx: float, sy: float, rect: Rect2) -> Variant:
	var l := layout_for(rect)
	var scale: float = l["scale"]
	var tx := (sx - float(l["ox"])) / scale
	var ty := (sy - float(l["oy"])) / scale
	if tx < 0.0 or ty < 0.0 or tx >= _world.map.w or ty >= _world.map.h:
		return null
	return Vector2(tx, ty)


func _draw_static(canvas: CanvasItem, rect: Rect2) -> void:
	var sw := ceili(rect.size.x / 2.0)
	var sh := ceili(rect.size.y / 2.0)
	if _noise_image == null or _noise_image.get_width() != sw:
		_noise_image = Image.create(sw, sh, false, Image.FORMAT_RGBA8)
		_noise_texture = ImageTexture.create_from_image(_noise_image)
	for y in sh:
		for x in sw:
			_noise_seed = (_noise_seed * 1103515245 + 12345) & 0xFFFFFFFF
			var v := (_noise_seed >> 24) & 0x3f
			var row := 10 if y % 3 == 0 else 0
			var g := mini(255, v + row + 8)
			_noise_image.set_pixel(x, y, Color8(g, mini(255, g + 6), mini(255, g + 10)))
	_noise_texture.update(_noise_image)
	canvas.draw_texture_rect(_noise_texture, Rect2(rect.position, Vector2(sw * 2, sh * 2)), false)
