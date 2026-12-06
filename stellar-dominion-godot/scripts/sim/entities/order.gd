class_name Order
extends RefCounted
## Aktueller Auftrag einer Einheit (`unit.order`), sim-intern. Typen siehe `Orders`.

var type: StringName
var x: float = 0.0
var y: float = 0.0
var target_id: int = 0
## Deploy: Wartezeit/Versuche
var wait: float = 0.0
var attempt: int = 0
## AttackMove: Ziel erreicht bzw. Versuche
var arrived: bool = false
var tries: int = 0


func _init(order_type: StringName, ox: float = 0.0, oy: float = 0.0, target: int = 0) -> void:
	type = order_type
	x = ox
	y = oy
	target_id = target


func copy() -> Order:
	var o := Order.new(type, x, y, target_id)
	o.wait = wait
	o.attempt = attempt
	o.arrived = arrived
	o.tries = tries
	return o
