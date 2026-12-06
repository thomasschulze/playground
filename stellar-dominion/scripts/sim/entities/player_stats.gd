class_name PlayerStats
extends RefCounted
## Zähler eines Spielers für Nachbesprechung und Bewertung (Read-Model; die Sim zählt, die Oberfläche liest).
## Szenenparameter (`DebriefParams`) und Missionsbewertung (`MissionRating`) führen das Objekt selbst; `snapshot()` friert den Stand ein.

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


## Unabhängige Kopie des aktuellen Stands (die Sim zählt am Original weiter).
func snapshot() -> PlayerStats:
	var copy := PlayerStats.new()
	copy.units_built = units_built
	copy.units_lost = units_lost
	copy.units_killed = units_killed
	copy.buildings_built = buildings_built
	copy.buildings_lost = buildings_lost
	copy.buildings_killed = buildings_killed
	copy.harvested = harvested
	return copy
