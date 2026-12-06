class_name Entity
extends RefCounted
## Gemeinsame Felder von Einheiten und Gebäuden (Read-Model-Felder siehe CONTRACT.md, in snake_case).
## Abbildung auf das JS-Original: maxHp → max_hp, turretFacing → turret_facing, fireFlash → fire_flash,
## targetId → target_id, burstLeft → burst_left, burstTimer → burst_timer, scanTimer → scan_timer.

var id: int
var type: String
var owner: int
## `&"unit"` oder `&"building"`
var kind: StringName
var is_building: bool
var x: float
var y: float
var z: float = 0.0
var hp: float
var max_hp: float
var turret_facing: float = PI / 2.0
var fire_flash: float = 0.0
var rank: int = 0

# intern
var def: Dictionary
## Waffendefinition oder `{}`; `armed` sagt, ob eine existiert.
var weapon: Dictionary = {}
var armed: bool = false
var armor: String = ""
var dead: bool = false
var target_id: int = 0
var cooldown: float = 0.0
var burst_left: int = 0
var burst_timer: float = 0.0
var scan_timer: float = 0.0
var kills: int = 0


## Kann gerade von Waffen anvisiert werden.
func targetable() -> bool:
	return not dead
