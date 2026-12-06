class_name InputController
extends Node
## Maus und Tastatur → Spielbefehle (src/ui/input.js): Schritte, Warten, Rasten, Heilen, Interagieren, Fertigkeiten mit Zielmodus,
## Klick-Reise, Anlaufen und Ansprechen, Auto-Erkunden. Setzt Overlays der Weltansicht (Pfad, Ziele, Hover).
## Fenster (Inventar, Dialoge, Menü) kommen in Phase 6: bis dahin sperrt nur `enabled`.

const SkillTable = preload("res://scripts/data/skills.gd")
const ClassTable = preload("res://scripts/data/classes.gd")
const TileTable = preload("res://scripts/data/tiles.gd")

const KEY_MOVES := {
	KEY_W: Vector2i(0, -1), KEY_UP: Vector2i(0, -1), KEY_KP_8: Vector2i(0, -1),
	KEY_S: Vector2i(0, 1), KEY_DOWN: Vector2i(0, 1), KEY_KP_2: Vector2i(0, 1),
	KEY_A: Vector2i(-1, 0), KEY_LEFT: Vector2i(-1, 0), KEY_KP_4: Vector2i(-1, 0),
	KEY_D: Vector2i(1, 0), KEY_RIGHT: Vector2i(1, 0), KEY_KP_6: Vector2i(1, 0),
	KEY_Q: Vector2i(-1, -1), KEY_KP_7: Vector2i(-1, -1), KEY_E: Vector2i(1, -1), KEY_KP_9: Vector2i(1, -1),
	KEY_Y: Vector2i(-1, 1), KEY_Z: Vector2i(-1, 1), KEY_KP_1: Vector2i(-1, 1), KEY_C: Vector2i(1, 1), KEY_KP_3: Vector2i(1, 1),
}
const REPEAT_MS := 90

signal hint_changed(text: String)

var enabled := true
var exploring := false
## Zielmodus {kind: "skill", id, valid: Array[Vector2i], aoe: int} oder null.
var targeting: Variant = null

var _game: Game
var _world: WorldView
var _pending: Variant = null  # {target, kind}
var _timer := 0.0
var _last_key_ms := 0
var _hover_tile: Variant = null


func _init(game: Game, world: WorldView) -> void:
	_game = game
	_world = world
	game.events.levelchanged.connect(func(_p: Dictionary) -> void:
		stop_auto()
		cancel())
	game.events.hit.connect(func(p: Dictionary) -> void:
		if p["target"] == game.player:
			stop_auto())
	game.events.spotted.connect(func(_p: Dictionary) -> void: stop_auto())


func live() -> bool:
	return enabled and _game.mode == Game.MODE_PLAY


func stop_auto() -> void:
	exploring = false
	_pending = null
	_game.cancel_travel()


# ------------------------------------------------------------------------------- Tastatur

func _unhandled_input(event: InputEvent) -> void:
	if event is InputEventKey and event.pressed:
		_on_key(event)
	elif event is InputEventMouseMotion:
		_on_mouse_move()
	elif event is InputEventMouseButton and event.pressed:
		if event.button_index == MOUSE_BUTTON_LEFT:
			_on_click()
		elif event.button_index == MOUSE_BUTTON_RIGHT:
			cancel()


func _on_key(e: InputEventKey) -> void:
	if not live():
		return
	var k := e.physical_keycode
	if k == KEY_ESCAPE:
		cancel()
		return
	stop_auto()
	if KEY_MOVES.has(k):
		var now := Time.get_ticks_msec()
		if e.echo and now - _last_key_ms < REPEAT_MS:
			return
		_last_key_ms = now
		cancel()
		var d: Vector2i = KEY_MOVES[k]
		_game.step(d.x, d.y)
		return
	if k >= KEY_1 and k <= KEY_6:
		begin_skill(ClassTable.CLASSES[_game.player.class_id]["skills"][k - KEY_1])
		return
	match k:
		KEY_SPACE, KEY_PERIOD, KEY_KP_5:
			cancel()
			_game.wait()
		KEY_F, KEY_ENTER, KEY_KP_ENTER:
			_game.interact()
		KEY_R:
			if not _game.rest_step():
				_game.log_text("Nicht mit Gegnern in Sicht." if not _game.hostiles_visible(true).is_empty() else "Du bist fit genug (Rasten bis 70 % LP).", "hint")
		KEY_X:
			start_explore()
		KEY_H:
			_game.quick_heal()
		KEY_G:
			_game.pickup_here()


func start_explore() -> void:
	if not live():
		return
	cancel()
	exploring = true
	_timer = 0.0


# ------------------------------------------------------------------------------- Zielmodus

func begin_skill(id: String) -> void:
	if not live():
		return
	var def: Dictionary = SkillTable.SKILLS[id]
	if targeting != null and targeting["id"] == id:
		cancel()
		return
	cancel()
	var chk := Skillbook.can_use_skill(_game, id)
	if not chk["ok"]:
		_game.log_text(chk["reason"], "warn")
		_game.events.sfx.emit("deny")
		return
	if def["target"] == "self":
		_game.use_skill(id)
		return
	var valid := Skillbook.valid_targets(_game, id)
	if valid.is_empty():
		_game.log_text("Kein Ziel in Reichweite." if def["target"] == "enemy" else "Kein gültiges Zielfeld.", "warn")
		_game.events.sfx.emit("deny")
		return
	targeting = {"kind": "skill", "id": id, "valid": valid, "aoe": int(def.get("aoe", 0))}
	_world.overlay.overlays["valid"] = valid
	_world.overlay.overlays["color"] = Color("#ffd24a")
	hint_changed.emit("%s: Ziel wählen (Klick) · Esc/Rechtsklick bricht ab" % def["name"])


func cancel() -> void:
	if targeting == null:
		return
	targeting = null
	var o := _world.overlay.overlays
	o["valid"] = []
	o["aoe"] = []
	o["path"] = []
	hint_changed.emit("")


# ------------------------------------------------------------------------------- Maus

func _tile_under_mouse() -> Variant:
	var t := _world.screen_to_tile(_world.get_local_mouse_position())
	return t if _game.level != null and _game.level.in_bounds(t.x, t.y) else null


func _clear_hover() -> void:
	var o := _world.overlay.overlays
	o["hover"] = null
	o["path"] = []
	o["hover_actor"] = null
	if targeting == null:
		o["aoe"] = []


func _on_mouse_move() -> void:
	if not live():
		_clear_hover()
		return
	var L := _game.level
	var o := _world.overlay.overlays
	var t: Variant = _tile_under_mouse()
	_hover_tile = t
	if t == null or not L.is_explored_at(t.x, t.y):
		_clear_hover()
		return
	o["hover"] = t
	o["hover_actor"] = L.actor_at(t.x, t.y) if L.is_visible_at(t.x, t.y) else null
	if targeting != null:
		var ok: bool = targeting["valid"].has(t)
		o["color"] = Color("#ffd24a") if ok else Color("#7a7a86")
		var aoe: Array[Vector2i] = []
		if ok and targeting["aoe"] > 0:
			for a in GridOps.area_tiles(t.x, t.y, targeting["aoe"]):
				if L.in_bounds(a.x, a.y) and not L.is_wall(a.x, a.y):
					aoe.append(a)
		o["aoe"] = aoe
		o["path"] = []
	else:
		var ha: Variant = o["hover_actor"]
		var enemy: bool = ha != null and (ha as Actor).kind == "enemy"
		o["color"] = Color("#ff5a4a") if enemy else Color.WHITE
		var far := not enemy and Const.dist(t, _game.player) > 1 and _game.hostiles_visible(true).is_empty()
		var path: Variant = _game.plan_path(t.x, t.y) if far else null
		o["path"] = path if path != null else []


func _on_click() -> void:
	if not live():
		return
	var t: Variant = _tile_under_mouse()
	if t == null:
		return
	var g := _game
	var L := g.level
	var p := g.player
	if targeting != null:
		if not targeting["valid"].has(t):
			g.log_text("Ungültiges Ziel.", "warn")
			return
		var id: String = targeting["id"]
		cancel()
		g.use_skill(id, t)
		return
	stop_auto()
	if not L.is_explored_at(t.x, t.y):
		return
	if t.x == p.x and t.y == p.y:
		g.pickup_here()
		g.interact()
		return
	var a: Actor = L.actor_at(t.x, t.y) if L.is_visible_at(t.x, t.y) else null
	if a != null and a.kind == "enemy":
		if g.can_attack(a):
			g.attack(a)
		else:
			approach(a, false)
		return
	if a != null and a.kind == "npc":
		if Const.dist(a, p) <= 1:
			g.talk(a)
		else:
			approach(a, true)
		return
	var pr: Variant = L.prop_at(t.x, t.y)
	if pr != null:
		var def: Dictionary = TileTable.PROP_DEFS[pr["type"]]
		if def.has("interact"):
			if Const.dist(Vector2i(pr["x"], pr["y"]), p) <= 1:
				g.interact_prop(pr)
			else:
				approach(pr, true, "prop")
			return
		if def.get("breakable", false) and Const.dist(Vector2i(pr["x"], pr["y"]), p) <= 1:
			g.step(t.x - p.x, t.y - p.y)
			return
	if Const.dist(t, p) == 1 and L.is_walkable(t.x, t.y):
		g.step(t.x - p.x, t.y - p.y)
		return
	g.start_travel(t.x, t.y)


## Läuft zu einem Feld neben dem Ziel; bei `interact` danach ansprechen/benutzen.
func approach(target: Variant, interact: bool, kind: String = "actor") -> void:
	var g := _game
	var p := g.player
	var L := g.level
	var pass_fn := func(x: int, y: int) -> bool: return L.is_walkable(x, y) and L.actor_at(x, y) == null
	var path: Variant = GridOps.find_path(L, p.x, p.y, target.x if target is Actor else target["x"], target.y if target is Actor else target["y"], pass_fn, 5000, true)
	if path == null or path.is_empty():
		g.log_text("Dorthin führt kein Weg.", "hint")
		return
	if interact:
		_pending = {"target": target, "kind": kind}
	if not g.hostiles_visible(true).is_empty():
		var n: Vector2i = path[0]
		g.step(n.x - p.x, n.y - p.y)
		return
	g.follow_path(path)


# ------------------------------------------------------------------------------- Automatik

func _process(dt: float) -> void:
	var g := _game
	if not live():
		exploring = false
		return
	_timer -= dt
	if _timer > 0.0:
		return
	if g.nav.is_travelling():
		_timer = 0.075
		g.travel_step()
		if not g.nav.is_travelling():
			_after_travel()
		return
	if _pending != null:
		_after_travel()
		return
	if exploring:
		_timer = 0.085
		if g.explore_step() != Navigator.EXPLORE_OK:
			exploring = false


func _after_travel() -> void:
	var pd: Variant = _pending
	_pending = null
	if pd == null:
		return
	var target: Variant = pd["target"]
	var pos := Vector2i(target.x, target.y) if target is Actor else Vector2i(target["x"], target["y"])
	if Const.dist(pos, _game.player) > 1:
		return
	if pd["kind"] == "prop":
		_game.interact_prop(target)
	elif target is Actor and (target as Actor).kind == "npc":
		_game.talk(target)
