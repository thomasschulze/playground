class_name SceneNavigator
extends RefCounted
## Szenenwechsel aus Sicht der Szenen (JS: `SceneNavigator`). Der Szenenmanager der App überschreibt beide Methoden.


## Wechselt mit Überblendung zur Szene `scene_name` (siehe `SceneNames`); `params` sind die Szenenparameter
## (`MissionParams`, `DebriefParams` oder `{ "back": StringName }`).
func go_to(_scene_name: StringName, _params: Dictionary = {}) -> void:
	pass


## Wechselt sofort ohne Überblendung (Start der Anwendung, Tests).
func go_to_immediately(_scene_name: StringName, _params: Dictionary = {}) -> void:
	pass
