class_name Progression
extends RefCounted
## Von Hand übertragene Funktionen aus src/data/classes.js (der Datenexport überspringt Funktionen).

const MAX_LEVEL := 20


## EP, die für den Aufstieg von `lvl` auf `lvl + 1` nötig sind.
static func xp_for_level(lvl: int) -> int:
	return JsMath.round(40.0 + float(lvl) * 38.0 + float(lvl * lvl) * 4.0)
