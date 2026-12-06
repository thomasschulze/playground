class_name SimWorld
extends RefCounted
## Die Simulationswelt: Entity-Register, Read-Model und die Dienste, die die Systeme teilen.
## Das Verhalten steckt in den Systemen; die Welt koordiniert nur.
##
## Andere Schichten sehen diese Klasse nie: `Sim.create_world()` verpackt sie in eine `SimulationApi`,
## die nur den Vertrag (CONTRACT.md §1–§2) offenlegt.

var map: GameMap
var tick := 0
var time := 0.0
var difficulty: String
var rng: Rng
var players: Array[PlayerState] = []
var units: Array[Unit] = []
var buildings: Array[Building] = []
var projectiles: Array[Projectile] = []
## Pro Spieler `{unitsBuilt, unitsLost, unitsKilled, buildingsBuilt, buildingsLost, buildingsKilled, harvested}`
var stats: Array[Dictionary] = []
var mission: MissionState = null
var next_id := 1
var events: Array[Dictionary] = []
## Id → Entity (lebende und noch nicht aufgeräumte tote)
var entities: Dictionary = {}
var attack_log: Dictionary = {}
var throttles: Dictionary = {}
var structure_version := 0
## Strukturtypen, die Missionsziele sind: KI verkauft sie nie (Typ → true)
var protected_structures: Dictionary = {}
## KI-Controller (`update(dt)`), werden vor den Systemen aktualisiert.
var controllers: Array[AIController] = []
var mission_system: MissionSystem = null

var pathfinder: Pathfinder
var commands: CommandHandler
var orders: OrderSystem
var movement: MovementSystem
var harvesting: HarvestSystem
var deployment: DeploySystem
var beasts: BeastSystem
var dropships: DropshipSystem
var combat: CombatSystem
var projectile_system: ProjectileSystem
var production: ProductionSystem
var economy: EconomySystem
var fog: FogSystem


func _init(game_map: GameMap, seed_value: int, difficulty_key: String = "normal") -> void:
	map = game_map
	difficulty = difficulty_key
	rng = Rng.new(seed_value)
	pathfinder = Pathfinder.new(map)
	pathfinder.rebuild_components()
	commands = CommandHandler.new(self)
	orders = OrderSystem.new(self)
	movement = MovementSystem.new(self)
	harvesting = HarvestSystem.new(self)
	deployment = DeploySystem.new(self)
	beasts = BeastSystem.new(self)
	dropships = DropshipSystem.new(self)
	combat = CombatSystem.new(self)
	projectile_system = ProjectileSystem.new(self)
	production = ProductionSystem.new(self)
	economy = EconomySystem.new(self)
	fog = FogSystem.new(self)


# ------------------------------------------------------------------ Aufbau

## Fügt einen Spieler hinzu. `cfg`: name, faction, color, isHuman?, team, credits, tech?, incomeMul?
func add_player(cfg: Dictionary) -> PlayerState:
	var p := PlayerState.new(map.w * map.h)
	p.index = players.size()
	p.player_name = cfg["name"]
	p.faction = cfg["faction"]
	p.color = cfg["color"]
	p.is_human = cfg.get("isHuman", false)
	p.team = int(cfg["team"])
	p.credits = float(cfg["credits"])
	if cfg.get("tech") != null:
		p.has_tech_list = true
		for t: String in cfg["tech"]:
			p.tech[t] = true
	p.income_mul = float(cfg.get("incomeMul", 1.0))
	players.append(p)
	stats.append({ "unitsBuilt": 0, "unitsLost": 0, "unitsKilled": 0, "buildingsBuilt": 0, "buildingsLost": 0, "buildingsKilled": 0, "harvested": 0.0 })
	return p


## Erzeugt eine Einheit. Bodengebundene Einheiten rasten auf der Feldmitte ein und reservieren sie;
## Flieger, Bestien und Landungsschiffe behalten ihre Position.
func add_unit(type: String, owner: int, x: float, y: float) -> Unit:
	var u := Unit.new(next_id, type, owner, x, y)
	next_id += 1
	if u.occupies_grid:
		var tile := map.tile_index_at(x, y)
		var c := map.tile_center(tile)
		u.tile = tile
		u.x = c.x
		u.y = c.y
		if map.unit_at[tile] == 0:
			map.unit_at[tile] = u.id
	u.guard_x = u.x
	u.guard_y = u.y
	u.scan_timer = rng.next() * 0.5
	units.append(u)
	entities[u.id] = u
	return u


## Erzeugt ein Gebäude mit Ecke oben links bei (tx,ty).
func add_building(type: String, owner: int, tx: int, ty: int, complete: bool = false) -> Building:
	var b := Building.new(next_id, type, owner, tx, ty)
	next_id += 1
	b.build_progress = 1.0 if complete else 0.0
	var walkable := 1 if b.is_walkable else 0
	for i in b.tiles(map.w):
		map.building_at[i] = b.id
		map.walkable_building[i] = walkable
	b.scan_timer = rng.next() * 0.4
	buildings.append(b)
	entities[b.id] = b
	structures_changed()
	return b


# ------------------------------------------------------------------ Dienste

## Stellt ein Ereignis in die Warteschlange (Typ aus Protocol.Event; Entity-Typen in `entityType`).
func emit(type: StringName, payload: Dictionary = {}) -> void:
	payload["type"] = type
	events.append(payload)
	if mission_system != null:
		mission_system.note_event(payload)


## Liefert true (und merkt sich die Zeit) höchstens einmal alle `seconds` je Schlüssel.
func throttle(key: String, seconds: float) -> bool:
	if throttles.has(key) and time - float(throttles[key]) < seconds:
		return false
	throttles[key] = time
	return true


func are_enemies(owner_a: int, owner_b: int) -> bool:
	if owner_a == owner_b:
		return false
	if owner_a == Const.NEUTRAL or owner_b == Const.NEUTRAL:
		return true
	return players[owner_a].team != players[owner_b].team


func income_multiplier(owner: int) -> float:
	if owner >= 0 and owner < players.size():
		return players[owner].income_mul
	return 1.0


func structures_changed() -> void:
	structure_version += 1


## Anzahl der Strukturen eines Typs eines Besitzers (`complete_only`: ohne Baustellen).
func count_buildings(owner: int, type: String, complete_only: bool = false) -> int:
	var n := 0
	for b in buildings:
		if not b.dead and b.owner == owner and b.type == type and (not complete_only or b.complete()):
			n += 1
	return n


## Mittelpunkt der Basis eines Spielers (Bauhof/HQ, sonst irgendeine Struktur, sonst Startzone).
func base_center(owner: int) -> Vector2:
	var any: Building = null
	for b in buildings:
		if b.dead or b.owner != owner:
			continue
		if b.def.get("produces") == "structure" or b.def.get("hq", false):
			return Vector2(b.x, b.y)
		if any == null and not b.is_wall:
			any = b
	if any != null:
		return Vector2(any.x, any.y)
	var z: Dictionary = map.zones[owner] if owner >= 0 and owner < map.zones.size() else map.zones[0]
	return Vector2(float(z["x"]) + 0.5, float(z["y"]) + 0.5)


## Der einzige Entfernungspfad: markiert die Entity als tot und räumt alle Raster und Registrierungen auf.
## Ereignisse und Statistik sind Sache des Aufrufers: ohne Ereignisse entfernen (verkauft, entfaltet, verbraucht,
## abgeflogen) = direkt `remove_entity`; mit Ereignissen `destroy` / `Damage.kill_entity` / `consume_unit`.
func remove_entity(e: Entity) -> void:
	if e.dead:
		return
	e.dead = true
	if not e.is_building:
		var u := e as Unit
		if u.tile >= 0 and map.unit_at[u.tile] == u.id:
			map.unit_at[u.tile] = 0
		if u.next_tile >= 0 and map.unit_at[u.next_tile] == u.id:
			map.unit_at[u.next_tile] = 0
		harvesting.detach(u)
		return
	var b := e as Building
	for i in b.tiles(map.w):
		if map.building_at[i] == b.id:
			map.building_at[i] = 0
			map.walkable_building[i] = 0
	if b.is_dock:
		harvesting.on_refinery_removed(b.id)
	structures_changed()


## Zerstört eine Entity mit allen Ereignissen (kein Killer).
func destroy(e: Entity) -> void:
	Damage.kill_entity(self, e, Const.NEUTRAL, null)


## Eine von einer Bestie verschlungene Einheit: Todesereignis und Statistik, keine Explosion.
func consume_unit(v: Unit, killer_owner: int) -> void:
	if v.dead:
		return
	v.hp = 0.0
	remove_entity(v)
	Damage.record_loss(self, v, killer_owner)


# ------------------------------------------------------------------ öffentliche API

## Schaltet die Simulation um genau einen TICK_DT weiter.
func step() -> void:
	var dt := Const.TICK_DT
	for c in controllers:
		c.update(dt)
	orders.update(dt)
	harvesting.update(dt)
	movement.update(dt)
	beasts.update(dt)
	dropships.update(dt)
	combat.update(dt)
	projectile_system.update(dt)
	production.update(dt)
	economy.update(dt)
	fog.update()
	if mission_system != null:
		mission_system.update(dt)
	_cleanup()
	tick += 1
	time = float(tick) * dt


func _cleanup() -> void:
	var any_dead_unit := false
	for u in units:
		if u.dead:
			any_dead_unit = true
			break
	if any_dead_unit:
		var alive: Array[Unit] = []
		for u in units:
			if u.dead:
				entities.erase(u.id)
			else:
				alive.append(u)
		units = alive
	var any_dead_building := false
	for b in buildings:
		if b.dead:
			any_dead_building = true
			break
	if any_dead_building:
		var alive_b: Array[Building] = []
		for b in buildings:
			if b.dead:
				entities.erase(b.id)
			else:
				alive_b.append(b)
		buildings = alive_b


## Gibt zu, ob der Befehl angenommen wurde.
func issue(player: int, command: Dictionary) -> bool:
	return commands.issue(player, command)


func drain_events() -> Array[Dictionary]:
	var out := events
	events = []
	return out


func get_entity(id: int) -> Entity:
	if id == 0:
		return null
	var e: Entity = entities.get(id)
	return e if (e != null and not e.dead) else null


## Oberste Einheit (Luft zuerst) oder Gebäude an Tile-Koordinaten.
func pick(x: float, y: float) -> Entity:
	var best: Unit = null
	var best_d := INF
	for u in units:
		if u.dead or u.submerged or u.is_dropship:
			continue
		var vy := u.y - u.z * Const.ALTITUDE_DRAW_FACTOR
		var d := Geometry.distance(u.x, vy, x, y)
		var r := 0.65 if u.is_air else (0.9 if u.is_beast else 0.55)
		if d > r:
			continue
		var score := d - (1.0 if u.is_air else 0.0)
		if score < best_d:
			best_d = score
			best = u
	if best != null:
		return best
	if x < 0.0 or y < 0.0 or x >= float(map.w) or y >= float(map.h):
		return null
	return get_entity(map.building_at[map.idx(floori(x), floori(y))])


## Einheiten (eines `owner`, falls >= 0 angegeben), deren sichtbare Position im Rechteck liegt.
func units_in_rect(x0: float, y0: float, x1: float, y1: float, owner: int = SimView.OWNER_ANY) -> Array[Unit]:
	var ax := minf(x0, x1)
	var bx := maxf(x0, x1)
	var ay := minf(y0, y1)
	var by := maxf(y0, y1)
	var out: Array[Unit] = []
	for u in units:
		if u.dead or u.is_dropship or (owner != SimView.OWNER_ANY and u.owner != owner):
			continue
		var vy := u.y - u.z * Const.ALTITUDE_DRAW_FACTOR
		if u.x >= ax and u.x <= bx and vy >= ay and vy <= by:
			out.append(u)
	return out


func can_place(player: int, item: String, tx: int, ty: int) -> bool:
	return production.can_place(player, item, tx, ty)


func build_options(player: int) -> Array[BuildOption]:
	return production.build_options(player)


func can_deploy(unit_id: int) -> bool:
	var e := get_entity(unit_id)
	return e != null and not e.is_building and deployment.can_deploy(e as Unit)


func can_attack(unit_id: int, target_id: int) -> bool:
	var u := get_entity(unit_id)
	if u == null or u.is_building or not u.armed:
		return false
	return Targeting.can_target(u.weapon, get_entity(target_id))


func can_enter(unit_id: int, target_id: int) -> bool:
	return Entering.enter_action(self, get_entity(unit_id), get_entity(target_id)) != &""


func is_visible(player: int, x: float, y: float) -> bool:
	return _fog_at(players[player].fog.visible, x, y)


func is_explored(player: int, x: float, y: float) -> bool:
	return _fog_at(players[player].fog.explored, x, y)


func _fog_at(layer: PackedByteArray, x: float, y: float) -> bool:
	var tx := floori(x)
	var ty := floori(y)
	if not map.in_bounds(tx, ty):
		return false
	return layer[map.idx(tx, ty)] == 1
