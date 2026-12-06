class_name Building
extends Entity
## Gebäude (Read-Model-Felder siehe CONTRACT.md).

var tx: int
var ty: int
var w: int
var h: int
var build_progress: float = 0.0
var producing: bool = false
var powered: bool = true
var repairing: bool = false
## Id der gerade entladenden Einheit (Raffinerie) oder 0
var docked: int = 0

# aus der Definition abgeleitet (unveränderlich)
## Mauer: zählt nicht als Basisgebäude (Platzierungsreichweite, Basismitte, Ziele)
var is_wall: bool
## Einheiten können das Gebäude überqueren (Teile des Fußabdrucks bleiben begehbar)
var is_walkable: bool
## Hat einen Entladeplatz für Erntefahrzeuge (Raffinerie)
var is_dock: bool
## Reparaturplattform: Fahrzeuge fahren hinein und werden repariert
var is_repair_pad: bool


func _init(building_id: int, building_type: String, building_owner: int, px: int, py: int) -> void:
	def = BuildingDefs.BUILDINGS.get(building_type, {})
	assert(not def.is_empty(), "Unknown building type: %s" % building_type)
	id = building_id
	type = building_type
	owner = building_owner
	is_building = true
	is_wall = def.get("wall", false) == true
	is_walkable = def.get("walkable", false) == true
	is_dock = def.has("dock")
	is_repair_pad = def.get("special") == "repair"
	tx = px
	ty = py
	var size: Array = def["size"]
	w = int(size[0])
	h = int(size[1])
	x = float(tx) + float(w) / 2.0
	y = float(ty) + float(h) / 2.0
	hp = float(def["hp"])
	max_hp = hp
	if def.get("weapon") != null:
		weapon = WeaponDefs.WEAPONS[def["weapon"]]
		armed = true
	armor = "building"


## Fertig gebaut.
func complete() -> bool:
	return build_progress >= 1.0


## Alle Feldindizes des Fußabdrucks (zeilenweise).
func tiles(map_w: int) -> PackedInt32Array:
	var out := PackedInt32Array()
	for yy in range(ty, ty + h):
		for xx in range(tx, tx + w):
			out.append(yy * map_w + xx)
	return out
