class_name MissionState
extends RefCounted
## `world.mission` (Read-Model): Ziele, Timer, Fortschritt, Status.

var id: int
var title: String
## `[{text, done}]`
var objectives: Array[Dictionary] = []
## Verbleibende Sekunden (Überleben) oder -1
var timer: float = -1.0
## `{harvested, goal}` oder leer
var progress: Dictionary = {}
var status: StringName = Protocol.MissionStatus.RUNNING
