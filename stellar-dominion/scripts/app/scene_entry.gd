class_name SceneEntry
extends RefCounted
## Eintrag des Szenenregisters (`SceneFactory.REGISTRY`): die Szenenklasse und die Art ihrer Parameter. Aus der Art leitet die
## Kommandozeile (`--mission`, `--back`) die Startparameter ab, ohne die Szenen einzeln zu kennen.

## Art der Szenenparameter.
enum Params {
	## Keine Parameter
	NONE,
	## `MissionParams` (Briefing, Landung, Spiel)
	MISSION,
	## `BackParams` (Optionen, Steuerung, Abspann)
	BACK,
}

## Szenenklasse mit dem Konstruktor `(services: Services, params: Dictionary)`
var scene_class: GDScript
var params: Params


func _init(scene: GDScript, param_kind: Params = Params.NONE) -> void:
	scene_class = scene
	params = param_kind
