class_name Unit
extends Entity
## Einheit. Öffentliche Felder folgen dem Read-Model in CONTRACT.md; die übrigen sind Sim-Zustand.

var facing: float = PI / 2.0
var moving: bool = false
var anim_time: float = 0.0
## Sichtbare Soldaten (Infanterie: 1..def.squad)
var squad: int
var cargo_fill: float = 0.0
var harvesting: bool = false
var submerged: bool = false
var state: String = "idle"

# intern
var move_class: StringName
## Feld, auf dem die Einheit steht (-1 bei Luft/Bestien/Landungsschiffen)
var tile: int = -1
## Reserviertes nächstes Feld (-1 am Feldmittelpunkt)
var next_tile: int = -1
var order: Order = null
var nav: Nav = null
var repath_timer: float = 0.0
var guard_x: float
var guard_y: float
## Getragene Ressource in Credits (Read-Model: cargo_fill 0..1)
var cargo_amount: float = 0.0
var harvest: HarvestState = null
var beast: BeastState = null
var ship: ShipState = null

# aus der Definition abgeleitet (unveränderlich)
var speed: float
var sight: float
var has_turret: bool
var is_air: bool
var is_vehicle: bool
var is_infantry: bool
## Belegt das Bodenraster (eine Einheit pro Feld)
var occupies_grid: bool
var is_harvester: bool
## Entfaltet sich zu einem Gebäude (MBF)
var is_deployer: bool
## Von einem eigenen System gesteuert (Bestie, Landungsschiff): nie wählbar oder befehlbar
var is_scripted: bool
var is_beast: bool
var is_dropship: bool
var untargetable: bool


func _init(unit_id: int, unit_type: String, unit_owner: int, px: float, py: float) -> void:
	def = UnitDefs.UNITS.get(unit_type, {})
	assert(not def.is_empty(), "Unknown unit type: %s" % unit_type)
	id = unit_id
	type = unit_type
	owner = unit_owner
	is_building = false
	x = px
	y = py
	move_class = StringName(def["move"])
	z = 1.0 if move_class == &"air" else 0.0
	hp = float(def["hp"])
	max_hp = hp
	squad = int(def["squad"])
	if def["weapon"] != null:
		weapon = WeaponDefs.WEAPONS[def["weapon"]]
		armed = true
	armor = def["armor"]
	guard_x = px
	guard_y = py
	speed = float(def["speed"])
	sight = float(def["sight"])
	has_turret = bool(def["turret"])
	is_air = move_class == &"air"
	is_vehicle = move_class == &"wheel" or move_class == &"track"
	is_infantry = move_class == &"foot"
	occupies_grid = is_infantry or is_vehicle
	var special: Variant = def.get("special")
	is_harvester = special == "harvest"
	is_deployer = special == "deploy"
	is_scripted = def.get("scripted", false) == true
	is_beast = special == "beast"
	is_dropship = special == "dropship"
	untargetable = def.get("untargetable", false) == true


func targetable() -> bool:
	return not dead and not untargetable and not submerged
