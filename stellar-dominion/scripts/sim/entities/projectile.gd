class_name Projectile
extends RefCounted
## Fliegendes Geschoss (Read-Model: id, type, x, y, z, angle, owner, age).

var id: int
var type: String
var x: float
var y: float
var z: float
var angle: float
var owner: int
var age: float = 0.0

# intern
var weapon_key: String
var weapon: Dictionary
var source_id: int
var sx: float
var sy: float
var z0: float
var tx: float
var ty: float
var target_id: int
var damage_mul: float
var total_dist: float
var dead: bool = false
var direct_target_id: int = 0
var target_air: bool = false


func _init(proj_id: int, key: String, weapon_def: Dictionary, proj_owner: int, source: int, px: float, py: float, pz: float, target_x: float, target_y: float, homing_target: int, dmg_mul: float) -> void:
	id = proj_id
	type = weapon_def["projectile"]
	x = px
	y = py
	z = pz
	angle = atan2(target_y - py, target_x - px)
	owner = proj_owner
	weapon_key = key
	weapon = weapon_def
	source_id = source
	sx = px
	sy = py
	z0 = pz
	tx = target_x
	ty = target_y
	target_id = homing_target
	damage_mul = dmg_mul
	var dx := target_x - px
	var dy := target_y - py
	total_dist = maxf(0.01, sqrt(dx * dx + dy * dy))
