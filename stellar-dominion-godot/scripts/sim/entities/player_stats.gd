class_name PlayerStats
extends RefCounted
## Zähler eines Spielers für Nachbesprechung und Bewertung (Read-Model; die Sim zählt, die Oberfläche liest).
## `to_dict()` liefert die Form des JS-Originals (Schlüssel `KEYS`) für Szenenparameter und die Missionsbewertung.

## Schlüssel von `to_dict()` (wertgleich zum JS-Original).
const KEYS: Array[String] = ["unitsBuilt", "unitsLost", "unitsKilled", "buildingsBuilt", "buildingsLost", "buildingsKilled", "harvested"]

var units_built: int = 0
var units_lost: int = 0
var units_killed: int = 0
var buildings_built: int = 0
var buildings_lost: int = 0
var buildings_killed: int = 0
## Geerntete und abgelieferte Credits.
var harvested: float = 0.0


## Eine eigene Entity ging verloren (Einheit oder Gebäude).
func record_loss(is_building: bool) -> void:
	if is_building:
		buildings_lost += 1
	else:
		units_lost += 1


## Eine feindliche Entity wurde vernichtet.
func record_kill(is_building: bool) -> void:
	if is_building:
		buildings_killed += 1
	else:
		units_killed += 1


func to_dict() -> Dictionary:
	return {
		"unitsBuilt": units_built, "unitsLost": units_lost, "unitsKilled": units_killed, "buildingsBuilt": buildings_built,
		"buildingsLost": buildings_lost, "buildingsKilled": buildings_killed, "harvested": harvested,
	}
