class_name WorldEvents
extends RefCounted
## Übersetzt Spielereignisse (GameEvents) in Darstellung: Bewegungs-Queues, Ausfallschritte, Treffer-Blitze, Zahlen, Partikel,
## Projektile, Lichtblitze, Wackeln (Renderer.bind/onMove/onAttack/onHit/onDeath/onFx in JS). Hält keinen Spielzustand.

const TILE := Const.TILE
const ROBOT_SPARKS: Array[Color] = [Color("#ffd070"), Color("#fff2a0"), Color("#8a94a4"), Color("#ff8a2a")]

var _game: Game
var _entities: EntityLayer
var _fx: Effects
var _stamp: Callable  # (kind: String, x: int, y: int)


func _init(game: Game, entities: EntityLayer, fx: Effects, stamp: Callable) -> void:
	_game = game
	_entities = entities
	_fx = fx
	_stamp = stamp
	var e := game.events
	e.move.connect(_on_move)
	e.attack.connect(_on_attack)
	e.hit.connect(_on_hit)
	e.miss.connect(func(p: Dictionary) -> void: _fx.add_float(p["target"].x, p["target"].y, "daneben", Color("#c8c8d8")))
	e.death.connect(_on_death)
	e.heal.connect(func(p: Dictionary) -> void: _fx.add_float(p["target"].x, p["target"].y, "+%d" % int(p["amount"]), Color("#7fe08a")))
	e.float_text.connect(func(p: Dictionary) -> void: _fx.add_float(int(p["x"]), int(p["y"]), String(p["text"]), Color(String(p.get("color", "#ffffff")))))
	e.bark.connect(func(p: Dictionary) -> void: _fx.add_bark(p["actor"], String(p["text"])))
	e.alert.connect(func(p: Dictionary) -> void: _entities.view_of(p["actor"]).alert = 1.0)
	e.fx.connect(_on_fx)
	e.projectile.connect(_on_projectile)
	e.smash.connect(_on_smash)
	e.chestopen.connect(_on_chestopen)
	e.itemspawn.connect(_on_itemspawn)
	e.levelup.connect(_on_levelup)
	e.bossdown.connect(func(_p: Dictionary) -> void:
		_fx.shake = 10.0
		_fx.screen_flash = 1.0)


## Trennt alle Verbindungen (beim Abbau des Weltansichts-Knotens).
func disconnect_all() -> void:
	for sig: Signal in [_game.events.move, _game.events.attack, _game.events.hit, _game.events.miss, _game.events.death, _game.events.heal, _game.events.float_text, _game.events.bark, _game.events.alert, _game.events.fx, _game.events.projectile, _game.events.smash, _game.events.chestopen, _game.events.itemspawn, _game.events.levelup, _game.events.bossdown]:
		for c in sig.get_connections():
			sig.disconnect(c["callable"])


static func _c(hex: String) -> Color:
	return Color(hex)


func _px(tx: float) -> float:
	return (tx + 0.5) * TILE


# ------------------------------------------------------------------------------- Bewegung, Angriff

func _on_move(p: Dictionary) -> void:
	var actor: Actor = p["actor"]
	var from: Vector2i = p["from"]
	var to: Vector2i = p["to"]
	var v := _entities.view_of(actor)
	var L := _game.level
	var vis := L != null and (L.is_visible_at(from.x, from.y) or L.is_visible_at(to.x, to.y) or actor.kind == "player")
	if not vis:
		v.teleport(to)
		return
	v.enqueue_move(from, to, bool(p.get("fast", false)))
	if (actor.kind == "player" or L.is_visible_at(to.x, to.y)) and not actor.flying and _fx.rand() < 0.6:
		_fx.particles.add({"x": _px(to.x) + (_fx.rand() - 0.5) * 6, "y": (to.y + 0.9) * TILE, "vx": (_fx.rand() - 0.5) * 8, "vy": -8.0, "life": 0.4, "color": Color("#8a8a94")})


func _on_attack(p: Dictionary) -> void:
	var attacker: Actor = p["attacker"]
	var target: Actor = p["target"]
	var kind: String = p.get("kind", "melee")
	var projectile: Variant = p.get("projectile")
	var v := _entities.view_of(attacker)
	var dx := signi(target.x - attacker.x)
	var dy := signi(target.y - attacker.y)
	v.start_lunge(dx, dy, kind != "melee")
	if target.x != attacker.x:
		v.facing = 1 if target.x > attacker.x else -1
	if projectile != null or kind == "ranged":
		var dd := maxi(absi(target.x - attacker.x), absi(target.y - attacker.y))
		var dur := maxf(0.07, dd * 0.02)
		var kind_name: String = String(projectile) if projectile != null else "bullet"
		var element: String = String(p["element"]) if p.get("element") != null else attacker.element
		_fx.add_projectile(kind_name, _px(attacker.x) + v.facing * 6, (attacker.y + 0.45) * TILE, _px(target.x), (target.y + 0.45) * TILE, dur, element)
		_fx.hit_delay["%d:%d" % [attacker.id, target.id]] = dur
		var mx := _px(attacker.x) + v.facing * 8
		var my := (attacker.y + 0.45) * TILE
		if kind_name != "zap":
			_fx.particles.burst(mx, my, 5, {"color": [_c("#ffd070"), Color.WHITE], "glow": true, "speed": 60.0, "spread": 0.8, "angle": atan2(target.y - attacker.y, target.x - attacker.x), "life": 0.15, "g": 0.0})
			_fx.flash_light(mx, my, _c("#ffd070"), 3.0, 0.7, 0.1)


func _on_projectile(p: Dictionary) -> void:
	var from: Vector2i = p["from"]
	var to: Vector2i = p["to"]
	var dd := maxi(absi(to.x - from.x), absi(to.y - from.y))
	var kind: String = p["kind"]
	_fx.add_projectile(kind, _px(from.x), (from.y + 0.45) * TILE, _px(to.x), (to.y + 0.45) * TILE, 0.28 if kind == "grenade" else maxf(0.07, dd * 0.02), String(p.get("element", "")))


# ------------------------------------------------------------------------------- Treffer, Tod

func _on_hit(p: Dictionary) -> void:
	var source: Variant = p.get("source")
	var target: Actor = p["target"]
	var dmg := int(p["dmg"])
	var absorbed := int(p.get("absorbed", 0))
	var crit := bool(p.get("crit", false))
	var element: String = String(p["element"]) if p.get("element") != null else ""
	var dot := bool(p.get("dot", false))
	var d := float(p.get("delay", 0.0))
	if source != null:
		var key := "%d:%d" % [source.id, target.id]
		d += float(_fx.hit_delay.get(key, 0.0))
		_fx.hit_delay.erase(key)
	var v := _entities.view_of(target)
	var px := _px(target.x)
	var py := (target.y + 0.45) * TILE
	var col := Color.WHITE
	match element:
		"elektro":
			col = _c("#7fe8ff")
		"feuer":
			col = _c("#ffa04a")
		"gift":
			col = _c("#8aff90")
		"blutung":
			col = _c("#ff5a5a")
		_:
			col = _c("#ff6a6a") if target.kind == "player" else Color.WHITE
	var txt := "Schild" if absorbed >= dmg else "%d%s" % [dmg - absorbed, "!" if crit else ""]
	_fx.add_float(target.x, target.y, txt, _c("#ffd24a") if crit else col, d, crit)
	_fx.after(d, func() -> void:
		v.flash = 0.16
		var robot := target.robot
		var elem_cols: Variant = Effects.ELEM_COLOR.get(element)
		var pal: Array
		if dot:
			pal = elem_cols if elem_cols != null else Effects.ELEM_COLOR["physisch"]
		elif robot:
			pal = ROBOT_SPARKS
		else:
			pal = Effects.ELEM_COLOR["blutung"]
		var colors: Array = pal
		if not (element == "physisch" or elem_cols == null):
			colors = (elem_cols as Array).duplicate()
			if not robot:
				colors.append_array(Effects.ELEM_COLOR["blutung"])
		_fx.particles.burst(px, py, 18 if crit else 9, {"color": colors, "glow": robot or (element != "" and element != "physisch"), "speed": 110.0 if crit else 75.0, "up": 25.0, "life": 0.45})
		if target.kind == "player":
			_fx.hurt_flash = minf(1.0, 0.4 + dmg / float(target.max_hp) * 2.0)
			_fx.add_shake(2.0 + dmg / float(target.max_hp) * 10.0)
		else:
			_fx.add_shake(4.0 if crit else 1.2)
		if element == "elektro":
			_fx.flash_light(px, py, _c("#6fe8ff"), 3.5, 0.8, 0.14)
		if element == "feuer":
			_fx.flash_light(px, py, _c("#ff8a2a"), 3.5, 0.7, 0.2))


func _on_death(p: Dictionary) -> void:
	var actor: Actor = p["actor"]
	if actor.kind == "player":
		return
	_entities.view_of(actor)
	_entities.start_ghost(actor)
	var px := _px(actor.x)
	var py := _px(actor.y)
	if actor.robot:
		_fx.particles.burst(px, py, 34, {"color": [_c("#ffd070"), _c("#fff2a0"), _c("#8a94a4"), _c("#ff8a2a"), _c("#3fe0ff")], "glow": true, "speed": 120.0, "up": 60.0, "life": 0.7})
		_fx.flash_light(px, py, _c("#ffb04a"), 5.0, 0.9, 0.3)
	else:
		_fx.particles.burst(px, py, 26, {"color": Effects.ELEM_COLOR["blutung"], "speed": 90.0, "up": 40.0, "life": 0.6, "size": 2})
	_fx.add_shake(12.0 if actor.boss else 2.5)
	_stamp.call("robot" if actor.robot else "blood", actor.x, actor.y)


func _on_smash(p: Dictionary) -> void:
	var pr: Dictionary = p["prop"]
	_fx.particles.burst(_px(pr["x"]), (pr["y"] + 0.6) * TILE, 20, {"color": [_c("#8a6a3a"), _c("#6a4a2a"), _c("#c8a060"), _c("#8a94a4")], "speed": 90.0, "up": 50.0, "life": 0.6, "size": 2})
	_fx.add_shake(1.5)


func _on_chestopen(p: Dictionary) -> void:
	var pr: Dictionary = p["prop"]
	var px := _px(pr["x"])
	var py: float = (pr["y"] + 0.3) * TILE
	_fx.particles.burst(px, py, 26, {"color": [_c("#ffd24a"), _c("#fff2a0"), Color.WHITE], "glow": true, "speed": 70.0, "up": 40.0, "life": 0.8})
	_fx.flash_light(px, py, _c("#ffd24a"), 5.0, 0.5, 0.7)


func _on_itemspawn(p: Dictionary) -> void:
	_fx.particles.burst(_px(p["x"]), _px(p["y"]), 6, {"color": [_c("#ffd24a"), Color.WHITE], "glow": true, "speed": 30.0, "up": 30.0, "life": 0.5, "size": 1})


func _on_levelup(_p: Dictionary) -> void:
	var pl := _game.player
	var px := _px(pl.x)
	var py := _px(pl.y)
	_fx.particles.burst(px, py, 40, {"color": [_c("#ffd24a"), _c("#fff2a0"), _c("#7fe0ff")], "glow": true, "speed": 90.0, "up": 80.0, "life": 1.1})
	_fx.flash_light(px, py, _c("#ffe8a0"), 8.0, 0.9, 0.9)


# ------------------------------------------------------------------------------- Fertigkeits-Effekte

func _on_fx(e: Dictionary) -> void:
	var delay := float(e.get("delay", 0.0))
	_fx.after(delay, func() -> void: _run_fx(e))


func _tile_center(e: Dictionary, dy: float = 0.5) -> Vector2:
	return Vector2(_px(e["x"]), (e["y"] + dy) * TILE)


func _run_fx(e: Dictionary) -> void:
	var fx := _fx
	match String(e["name"]):
		"blast":
			var element := String(e.get("element", "physisch"))
			var c: Array = Effects.ELEM_COLOR.get(element, Effects.ELEM_COLOR["physisch"])
			var tiles: Array = e["tiles"]
			var cx := 0.0
			var cy := 0.0
			for t: Vector2i in tiles:
				cx += t.x
				cy += t.y
			cx = (cx / tiles.size() + 0.5) * TILE
			cy = (cy / tiles.size() + 0.5) * TILE
			for t: Vector2i in tiles:
				var px := _px(t.x)
				var py := (t.y + 0.5) * TILE
				fx.particles.burst(px, py, 5, {"color": c, "glow": true, "speed": 70.0, "up": 30.0, "life": 0.5})
				fx.add_ring(px, py, 0.35, 14.0, c[0], -fx.rand() * 0.05)
			fx.flash_light(cx, cy, c[0], 6.0, 1.0, 0.35)
			fx.add_shake(4.0)
		"shot":
			var t0: Vector2i = e["tiles"][0]
			var from: Vector2i = e["from"]
			var element := String(e.get("element", ""))
			fx.add_projectile("plasma" if element == "elektro" else "bullet", _px(from.x), (from.y + 0.45) * TILE, _px(t0.x), (t0.y + 0.5) * TILE, 0.1, element)
			fx.particles.burst(_px(t0.x), (t0.y + 0.5) * TILE, 8, {"color": [_c("#ffd070"), Color.WHITE, _c("#8a94a4")], "glow": true, "speed": 70.0, "life": 0.3})
		"heal":
			var pos := _tile_center(e)
			for i in 12:
				fx.particles.add({"x": pos.x + (fx.rand() - 0.5) * 16, "y": pos.y + 8, "vy": -24.0 - fx.rand() * 20, "life": 0.9, "color": [_c("#7fe08a"), _c("#c8ffd0"), Color.WHITE][i % 3], "glow": true, "size": 2 if i % 4 == 0 else 1, "delay": fx.rand() * 0.3})
			fx.flash_light(pos.x, pos.y, _c("#7fe08a"), 4.0, 0.6, 0.6)
		"buff":
			var pos := _tile_center(e)
			var col := Color(String(e.get("color", "#ffffff")))
			fx.add_ring(pos.x, pos.y + 8, 0.5, 16.0, col)
			fx.particles.burst(pos.x, pos.y, 14, {"color": [col, Color.WHITE], "glow": true, "speed": 50.0, "up": 30.0, "life": 0.7})
			fx.flash_light(pos.x, pos.y, col, 4.0, 0.6, 0.5)
		"whirl":
			var pos := _tile_center(e)
			fx.add_ring(pos.x, pos.y, 0.3, 26.0, _c("#e8eef6"))
			fx.particles.burst(pos.x, pos.y, 18, {"color": [_c("#e8eef6"), _c("#aab4c4")], "speed": 110.0, "life": 0.3, "g": 0.0})
		"emp":
			var pos := _tile_center(e)
			for i in 3:
				fx.add_ring(pos.x, pos.y, 0.5, (float(e["r"]) + 0.5) * TILE, _c("#7fe8ff"), -i * 0.08)
			fx.flash_light(pos.x, pos.y, _c("#7fe8ff"), 6.0, 1.0, 0.5)
			fx.add_shake(3.0)
		"blink":
			var pos := _tile_center(e)
			fx.particles.burst(pos.x, pos.y, 20, {"color": [_c("#a8e8ff"), Color.WHITE, _c("#3fe0ff")], "glow": true, "speed": 70.0, "up": 40.0, "life": 0.5})
			fx.flash_light(pos.x, pos.y, _c("#a8e8ff"), 4.0, 0.8, 0.3)
		"dust":
			var pos := _tile_center(e, 0.8)
			fx.particles.burst(pos.x, pos.y, 12, {"color": [_c("#8a8a94"), _c("#6a6a74")], "speed": 40.0, "up": 10.0, "life": 0.5, "g": 0.0})
		"spawn":
			var pos := _tile_center(e)
			fx.particles.burst(pos.x, pos.y, 16, {"color": [_c("#3fe0ff"), Color.WHITE], "glow": true, "speed": 60.0, "life": 0.5})
			fx.flash_light(pos.x, pos.y, _c("#3fe0ff"), 4.0, 0.8, 0.4)
		"roar":
			var pos := _tile_center(e)
			fx.add_ring(pos.x, pos.y, 0.6, 80.0, _c("#ff4a3a"))
			fx.add_shake(8.0)
