class_name MissionState
extends RefCounted
## `world.mission` (Read-Model): Ziele, Timer, Fortschritt, Status.

var id: int
var title: String
var objectives: Array[MissionObjective] = []
## Verbleibende Sekunden (Überleben) oder -1
var timer: float = -1.0
## Ernte-Fortschritt oder `null`, wenn die Mission kein Erntenziel hat.
var progress: MissionProgress = null
var status: StringName = Protocol.MissionStatus.RUNNING


## Das erste unerfüllte Ziel oder `null`, wenn alle erfüllt sind.
func open_objective() -> MissionObjective:
	for o in objectives:
		if not o.done:
			return o
	return null
