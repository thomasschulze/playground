class_name HarvestState
extends RefCounted
## Zustand eines Erntefahrzeugs (gehört ausschließlich dem HarvestSystem).
## state: seek | toField | mine | toRefinery | unload

var state: StringName = &"seek"
var field_x: float
var field_y: float
var claim: int = -1
var refinery_id: int = 0
var timer: float = 0.0
var unloaded: float = 0.0


func _init(fx: float, fy: float) -> void:
	field_x = fx
	field_y = fy
