class_name MissionProgress
extends RefCounted
## Ernte-Fortschritt einer Mission (Ziel „harvest“): bisher geerntet und Zielmenge (geschrieben nur vom `MissionSystem`).

var harvested: int = 0
var goal: float


func _init(goal_amount: float) -> void:
	goal = goal_amount


## Anteil 0..1 (0 bei fehlendem Ziel).
func fraction() -> float:
	return float(harvested) / goal if goal > 0.0 else 0.0
