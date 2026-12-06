class_name Sim
extends RefCounted
## Öffentlicher Einstieg in die Simulationsschicht (Port von sim/index.js):
##   var world := Sim.create_world(MissionDefs.mission_by_id(1), {Sim.OPT_DIFFICULTY: "normal"})
##   world.step(); world.issue(0, {...}); world.drain_events()

## Optionsschlüssel von `create_world` (wertgleich zum JS-Vertrag).
## Schwierigkeit: `"easy"` | `"normal"` | `"hard"` (Standard `"normal"`).
const OPT_DIFFICULTY := "difficulty"
## `bool`: auch Spieler 0 wird von einer KI gespielt (Soak-Tests, Demo-Modus; Standard false).
const OPT_AI_FOR_HUMAN := "aiForHuman"
const _KNOWN_OPTIONS: Array[String] = [OPT_DIFFICULTY, OPT_AI_FOR_HUMAN]


## Erzeugt eine Welt für eine Missionsdefinition. `options`: `{OPT_DIFFICULTY?: String, OPT_AI_FOR_HUMAN?: bool}`;
## unbekannte Schlüssel werden mit `push_warning` gemeldet (und ignoriert).
static func create_world(mission_def: Dictionary, options: Dictionary = {}) -> SimulationApi:
	for key: Variant in options:
		if not _KNOWN_OPTIONS.has(key):
			push_warning("Sim.create_world: unbekannte Option '%s' (erlaubt: %s)" % [key, ", ".join(_KNOWN_OPTIONS)])
	return SimulationApi.new(MissionSetup.create_mission_world(mission_def, options))


## Produktionskategorie eines baubaren Eintrags oder `&""`.
static func category_of(item: String) -> StringName:
	return ProductionSystem.category_of(item)
