class_name SimulationApi
extends RefCounted
## Das einzige Gesicht der Sim für andere Schichten (CONTRACT.md §1–§2).
##
## Umhüllt eine SimWorld und leitet nur Read-Model-Felder sowie die Vertragsabfragen/-befehle weiter.
## Sim-interne Dienste (emit, add_unit, Systeme, rng …) sind nicht erreichbar. Ehrliche Grenze: Die Getter
## liefern die LEBENDEN Sim-Objekte (keine Kopien, für Tempo); sie sind per Konvention schreibgeschützt.

## Platzhalter für `units_in_rect`: Einheiten aller Besitzer.
const OWNER_ANY := -2

var _w: SimWorld

var tick: int:
	get: return _w.tick
var time: float:
	get: return _w.time
var map: GameMap:
	get: return _w.map
var players: Array[PlayerState]:
	get: return _w.players
var units: Array[Unit]:
	get: return _w.units
var buildings: Array[Building]:
	get: return _w.buildings
var projectiles: Array[Projectile]:
	get: return _w.projectiles
var mission: MissionState:
	get: return _w.mission
var stats: Array[Dictionary]:
	get: return _w.stats


func _init(world: SimWorld) -> void:
	_w = world


## Schaltet genau einen TICK_DT weiter.
func step() -> void:
	_w.step()


## Sendet einen Befehl für einen Spieler; liefert, ob die Sim ihn angenommen hat.
func issue(player: int, command: Dictionary) -> bool:
	return _w.issue(player, command)


func drain_events() -> Array[Dictionary]:
	return _w.drain_events()


## Lebende Einheit oder Gebäude mit der Id, sonst null.
func get_entity(id: int) -> Entity:
	return _w.get_entity(id)


func pick(x: float, y: float) -> Entity:
	return _w.pick(x, y)


## `OWNER_ANY` = Einheiten aller Besitzer. Einheiten (optional nur von `owner`), deren sichtbare Position im Tile-Rechteck liegt.
func units_in_rect(x0: float, y0: float, x1: float, y1: float, owner: int = OWNER_ANY) -> Array[Unit]:
	return _w.units_in_rect(x0, y0, x1, y1, owner)


func can_place(player: int, item: String, tx: int, ty: int) -> bool:
	return _w.can_place(player, item, tx, ty)


func build_options(player: int) -> Array[Dictionary]:
	return _w.build_options(player)


func can_deploy(unit_id: int) -> bool:
	return _w.can_deploy(unit_id)


func can_attack(unit_id: int, target_id: int) -> bool:
	return _w.can_attack(unit_id, target_id)


func can_enter(unit_id: int, target_id: int) -> bool:
	return _w.can_enter(unit_id, target_id)


func are_enemies(a: int, b: int) -> bool:
	return _w.are_enemies(a, b)


func base_center(owner: int) -> Vector2:
	return _w.base_center(owner)


func is_visible(player: int, x: float, y: float) -> bool:
	return _w.is_visible(player, x, y)


func is_explored(player: int, x: float, y: float) -> bool:
	return _w.is_explored(player, x, y)
