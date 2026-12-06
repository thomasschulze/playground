class_name Sim
extends RefCounted
## Öffentlicher Einstieg in die Simulationsschicht (Port von sim/index.js):
##   var world := Sim.create_world(MissionDefs.mission_by_id(1), {"difficulty": "normal"})
##   world.step(); world.issue(0, {...}); world.drain_events()


## Erzeugt eine Welt für eine Missionsdefinition. `options`: `{difficulty?: String, aiForHuman?: bool}`
## (aiForHuman: auch Spieler 0 wird von einer KI gespielt, für Soak-Tests und Demo-Modus).
static func create_world(mission_def: Dictionary, options: Dictionary = {}) -> SimulationApi:
	return SimulationApi.new(MissionSetup.create_mission_world(mission_def, options))


## Produktionskategorie eines baubaren Eintrags oder `&""`.
static func category_of(item: String) -> StringName:
	return ProductionSystem.category_of(item)
