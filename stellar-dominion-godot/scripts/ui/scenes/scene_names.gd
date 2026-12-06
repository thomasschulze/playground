class_name SceneNames
extends RefCounted
## Szenenkennungen und ihre Parameter (Port von ui/scenes/sceneNames.js). Werte wie im JS.

const TITLE := &"title"
const GALAXY := &"galaxy"
const BRIEFING := &"briefing"
const LANDING := &"landing"
const GAME := &"game"
const DEBRIEF := &"debrief"
const MISSION_SELECT := &"missionSelect"
const OPTIONS := &"options"
const HELP := &"help"
const CREDITS := &"credits"
const ENDING := &"ending"

const ALL: Array[StringName] = [TITLE, GALAXY, BRIEFING, LANDING, GAME, DEBRIEF, MISSION_SELECT, OPTIONS, HELP, CREDITS, ENDING]

## Parameter je Szene (Schlüssel der Parameter-Dictionaries):
##   briefing, landing, game:   { "missionId": int }
##   options, help, credits:    { "back": StringName }  (Szene, zu der zurückgekehrt wird)
##   debrief: { "missionId": int, "won": bool, "stats": Dictionary, "rating": int (1..3, MissionRating),
##              "time": float (Sekunden), "reason": String ("" bei Sieg) }


static func is_scene(scene_name: StringName) -> bool:
	return ALL.has(scene_name)
