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

## Zielmodus einer Fertigkeit: Skill-ID, gültige Zielfelder und Radius der Fläche (0 = Einzelziel).
class Targeting:
	var skill_id: String
	var valid: Array[Vector2i]
	var aoe_radius: int

	func _init(p_skill_id: String, p_valid: Array[Vector2i], p_aoe_radius: int) -> void:
		skill_id = p_skill_id
		valid = p_valid
		aoe_radius = p_aoe_radius


## Wohin nach dem Anlaufen: ein Akteur ansprechen oder ein Prop benutzen.
class Followup:
	var actor: Actor  # gesetzt: ansprechen (NPC)
	var prop: Dictionary  # nicht leer: benutzen

	func position() -> Vector2i:
		return Vector2i(actor.x, actor.y) if actor != null else Vector2i(prop["x"], prop["y"])


var enabled := true

var _game: Game
var _world: WorldView
var _state: OverlayState
var _scope := SignalScope.new()
var _targeting: Targeting = null
var _exploring := false
var _followup: Followup = null
var _timer := 0.0
var _last_key_ms := 0


func _init(game: Game, world: WorldView, state: OverlayState) -> void:
	_game = game
	_world = world
	_state = state
	_scope.bind(game.events.levelchanged, _on_level_changed)
	_scope.bind(game.events.hit, _on_hit)
	_scope.bind(game.events.spotted, _on_spotted)


func _exit_tree() -> void:
	_scope.release()


func _on_level_changed(_p: Dictionary) -> void:
	stop_auto()
	cancel_targeting()


func _on_hit(p: Dictionary) -> void:
	if p["target"] == _game.player:
		stop_auto()


func _on_spotted(_p: Dictionary) -> void:
	stop_auto()


func is_targeting() -> bool:
	return _targeting != null


func is_exploring() -> bool:
	return _exploring


func _accepts_input() -> bool:
	return enabled and _game.mode == Game.MODE_PLAY


## Bricht Reise, Auto-Erkunden und eine vorgemerkte Interaktion ab.
func stop_auto() -> void:
	_exploring = false
	_followup = null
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
			cancel_targeting()


func _on_key(e: InputEventKey) -> void:
	if not _accepts_input():
		return
	var k := e.physical_keycode
	if k == KEY_ESCAPE:
		cancel_targeting()
		return
	stop_auto()
	if KEY_MOVES.has(k):
		var now := Time.get_ticks_msec()
		if e.echo and now - _last_key_ms < REPEAT_MS:
			return
		_last_key_ms = now
		cancel_targeting()
		var d: Vector2i = KEY_MOVES[k]
		_game.step(d.x, d.y)
		return
	if k >= KEY_1 and k <= KEY_6:
		var skills: Array = ClassTable.CLASSES[_game.player.class_id]["skills"]
		if k - KEY_1 < skills.size():
			begin_skill(skills[k - KEY_1])
		return
	match k:
		KEY_SPACE, KEY_PERIOD, KEY_KP_5:
			cancel_targeting()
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
	if not _accepts_input():
		return
	cancel_targeting()
	_exploring = true
	_timer = 0.0


# ------------------------------------------------------------------------------- Zielmodus

func begin_skill(id: String) -> void:
	if not _accepts_input():
		return
	var def: Dictionary = SkillTable.SKILLS[id]
	if _targeting != null and _targeting.skill_id == id:
		cancel_targeting()
		return
	cancel_targeting()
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
	_targeting = Targeting.new(id, valid, int(def.get("aoe", 0)))
	_state.valid = valid
	_state.color = OverlayState.COLOR_TARGET
	hint_changed.emit("%s: Ziel wählen (Klick) · Esc/Rechtsklick bricht ab" % def["name"])


## Beendet den Zielmodus (falls aktiv) und räumt Zielmarkierungen weg.
func cancel_targeting() -> void:
	if _targeting == null:
		return
	_targeting = null
	_state.clear_targeting()
	hint_changed.emit("")


# ------------------------------------------------------------------------------- Maus

func _tile_under_mouse() -> Variant:
	var t := _world.screen_to_tile(_world.get_local_mouse_position())
	return t if _game.level != null and _game.level.in_bounds(t.x, t.y) else null


func _on_mouse_move() -> void:
	if not _accepts_input():
		_state.clear_hover(_targeting != null)
		return
	var L := _game.level
	var t: Variant = _tile_under_mouse()
	if t == null or not L.is_explored_at(t.x, t.y):
		_state.clear_hover(_targeting != null)
		return
	var tile: Vector2i = t
	var hovered: Actor = L.actor_at(tile.x, tile.y) if L.is_visible_at(tile.x, tile.y) else null
	if _targeting != null:
		var ok := _targeting.valid.has(tile)
		var aoe: Array[Vector2i] = []
		if ok and _targeting.aoe_radius > 0:
			for a: Vector2i in GridOps.area_tiles(tile.x, tile.y, _targeting.aoe_radius):
				if L.in_bounds(a.x, a.y) and not L.is_wall(a.x, a.y):
					aoe.append(a)
		_state.set_hover(tile, OverlayState.COLOR_TARGET if ok else Color("#7a7a86"), hovered)
		_state.aoe = aoe
		_state.path = []
	else:
		var enemy := hovered != null and hovered.kind == "enemy"
		_state.set_hover(tile, Color("#ff5a4a") if enemy else Color.WHITE, hovered)
		var far := not enemy and Const.dist(tile, _game.player) > 1 and _game.hostiles_visible(true).is_empty()
		var path: Variant = _game.plan_path(tile.x, tile.y) if far else null
		var typed: Array[Vector2i] = []
		if path != null:
			typed.assign(path)
		_state.path = typed


func _on_click() -> void:
	if not _accepts_input():
		return
	var t: Variant = _tile_under_mouse()
	if t == null:
		return
	var g := _game
	var L := g.level
	var p := g.player
	if _targeting != null:
		if not _targeting.valid.has(t):
			g.log_text("Ungültiges Ziel.", "warn")
			return
		var id := _targeting.skill_id
		cancel_targeting()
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
			_approach(Vector2i(a.x, a.y), null)
		return
	if a != null and a.kind == "npc":
		if Const.dist(a, p) <= 1:
			g.talk(a)
		else:
			var f := Followup.new()
			f.actor = a
			_approach(Vector2i(a.x, a.y), f)
		return
	var pr: Variant = L.prop_at(t.x, t.y)
	if pr != null:
		var def: Dictionary = TileTable.PROP_DEFS[pr["type"]]
		if def.has("interact"):
			if Const.dist(Vector2i(pr["x"], pr["y"]), p) <= 1:
				g.interact_prop(pr)
			else:
				var f := Followup.new()
				f.prop = pr
				_approach(Vector2i(pr["x"], pr["y"]), f)
			return
		if def.get("breakable", false) and Const.dist(Vector2i(pr["x"], pr["y"]), p) <= 1:
			g.step(t.x - p.x, t.y - p.y)
			return
	if Const.dist(t, p) == 1 and L.is_walkable(t.x, t.y):
		g.step(t.x - p.x, t.y - p.y)
		return
	g.start_travel(t.x, t.y)


## Läuft zu einem Feld neben `goal`; mit `followup` danach ansprechen bzw. benutzen.
func _approach(goal: Vector2i, followup: Followup) -> void:
	var g := _game
	var p := g.player
	var L := g.level
	var pass_fn := func(x: int, y: int) -> bool: return L.is_walkable(x, y) and L.actor_at(x, y) == null
	var path: Variant = GridOps.find_path(L, p.x, p.y, goal.x, goal.y, pass_fn, 5000, true)
	if path == null or path.is_empty():
		g.log_text("Dorthin führt kein Weg.", "hint")
		return
	_followup = followup
	if not g.hostiles_visible(true).is_empty():
		var n: Vector2i = path[0]
		g.step(n.x - p.x, n.y - p.y)
		return
	g.follow_path(path)


# ------------------------------------------------------------------------------- Automatik

func _process(dt: float) -> void:
	var g := _game
	if not _accepts_input():
		_exploring = false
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
	if _followup != null:
		_after_travel()
		return
	if _exploring:
		_timer = 0.085
		if g.explore_step() != Navigator.EXPLORE_OK:
			_exploring = false


func _after_travel() -> void:
	var f := _followup
	_followup = null
	if f == null or Const.dist(f.position(), _game.player) > 1:
		return
	if f.actor != null:
		_game.talk(f.actor)
	else:
		_game.interact_prop(f.prop)
