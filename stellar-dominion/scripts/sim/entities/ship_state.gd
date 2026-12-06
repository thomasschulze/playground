class_name ShipState
extends RefCounted
## Zustand eines Landungsschiffs. phase: approach | descend | unload | ascend | depart

var phase: StringName = &"approach"
var land_x: float
var land_y: float
var exit_x: float
var exit_y: float
var cargo: Array[String] = []
var timer: float = 0.0
var announce: bool = false
## Auftrag, den entladene bewaffnete Einheiten erhalten (oder null)
var cargo_order: Order = null
