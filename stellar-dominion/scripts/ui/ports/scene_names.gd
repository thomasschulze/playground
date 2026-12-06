class_name SceneNames
extends RefCounted
## Szenenkennungen. Welche Szenen es gibt, legt die `SceneFactory` (app) fest; ein Test prüft, dass jede Kennung dort eingetragen ist.
## Parameter je Szene (Schlüssel der Parameter-Dictionaries, siehe `MissionParams`, `DebriefParams`, `BackParams`):
##   briefing, landing, game:   `MissionParams`
##   options, help, credits:    `BackParams` (Szene, zu der zurückgekehrt wird)
##   debrief:                   `DebriefParams`

const TITLE := &"title"
const GALAXY := &"galaxy"
const BRIEFING := &"briefing"
const LANDING := &"landing"
const GAME := &"game"
const DEBRIEF := &"debrief"
const MISSION_SELECT := &"mission_select"
const OPTIONS := &"options"
const HELP := &"help"
const CREDITS := &"credits"
const ENDING := &"ending"
