class_name WarnOnce
extends RefCounted
## Meldet einen unbekannten Schlüssel (Track, Effekt, Ansage, Atlas-Rahmen, Farbname …) höchstens einmal je Schlüssel und
## merkt sich die gemeldeten Schlüssel für Tests und Diagnose. Ersetzt die sechs Kopien „Dictionary + `has` + `push_warning`“.

var _seen: Dictionary = {}


## Wahr genau beim ersten Mal, dass `key` gemeldet wird (und merkt ihn sich).
func first(key: String) -> bool:
	if _seen.has(key):
		return false
	_seen[key] = true
	return true


## `push_warning(message)` beim ersten Mal für `key`; liefert, ob gemeldet wurde.
func warn(key: String, message: String) -> bool:
	if not first(key):
		return false
	push_warning(message)
	return true


## `push_error(message)` beim ersten Mal für `key`; liefert, ob gemeldet wurde.
func error(key: String, message: String) -> bool:
	if not first(key):
		return false
	push_error(message)
	return true


## Bisher gemeldete Schlüssel in der Reihenfolge der ersten Meldung.
func keys() -> Array[String]:
	var out: Array[String] = []
	out.assign(_seen.keys())
	return out
