class_name MissionObjective
extends RefCounted
## Ein Missionsziel im Read-Model: Anzeigetext und Erfüllungszustand (geschrieben nur vom `MissionSystem`).

var text: String
var done: bool = false


func _init(objective_text: String) -> void:
	text = objective_text
