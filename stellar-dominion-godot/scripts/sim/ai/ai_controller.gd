class_name AIController
extends RefCounted
## Computerspieler. Gibt dieselben Befehle über `world.issue` wie ein Mensch.

const THINK_INTERVAL := 0.5

var world: SimWorld
var player: int
var profile: Dictionary
var timer: float
var base: BasePlanner
var production: ProductionPlanner
var army: ArmyCommander


## `cfg`: `{difficulty?, aggression?, overrides?}`; overrides ersetzen Profilfelder (z. B. vorsichtiger Stellvertreter).
func _init(w: SimWorld, p: int, cfg: Dictionary = {}) -> void:
	world = w
	player = p
	profile = AiProfile.make(cfg.get("difficulty", w.difficulty), float(cfg.get("aggression", 0.5)))
	var overrides: Dictionary = cfg.get("overrides", {})
	for k in overrides:
		profile[k] = overrides[k]
	timer = 0.1 + float(p) * 0.13
	base = BasePlanner.new(w, p, profile)
	production = ProductionPlanner.new(w, p, profile)
	army = ArmyCommander.new(w, p, profile)


func update(dt: float) -> void:
	timer -= dt
	if timer > 0.0:
		return
	timer = THINK_INTERVAL
	var p := world.players[player]
	if p.defeated:
		return
	_deploy_mcv()
	base.update()
	production.update()
	army.update()


func _deploy_mcv() -> void:
	if world.count_buildings(player, "cyard") > 0:
		return
	var mcv: Unit = null
	for u in world.units:
		if not u.dead and u.owner == player and u.def.get("special") == "deploy":
			mcv = u
			break
	if mcv == null or not Navigation.is_nav_idle(mcv):
		return
	if world.can_deploy(mcv.id):
		world.issue(player, { "type": Protocol.Command.DEPLOY, "id": mcv.id })
		return
	var spot: Variant = _find_deploy_spot(mcv)
	if spot != null:
		world.issue(player, { "type": Protocol.Command.MOVE, "ids": [mcv.id], "x": (spot as Vector2).x, "y": (spot as Vector2).y })


## Nächstes Feld (Mitte, Tile-Koordinaten) im Umkreis von 9, auf dem die MBF entfalten könnte, oder null.
func _find_deploy_spot(mcv: Unit) -> Variant:
	var map := world.map
	var deployment := world.deployment
	var visit := func(x: int, y: int, _r: int) -> Variant:
		return Vector2(float(x) + 0.5, float(y) + 0.5) if (map.in_bounds(x, y) and deployment.can_deploy_at(mcv, map.idx(x, y))) else null
	return Geometry.ring_search(floori(mcv.x), floori(mcv.y), 9, visit, 1)
