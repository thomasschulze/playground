class_name SimEvent
extends RefCounted
## Lesende Sicht auf ein Sim-Ereignis (`Protocol.Event.*`, Dictionary mit camelCase-Schlüsseln, CONTRACT_GODOT.md). Die Sim-Grenze
## bleibt das Dictionary; dieser schmale Wrapper kapselt nur die Lesekonventionen der Verbraucher: Besitzer fehlt = `NO_OWNER`,
## Position `x`/`y` fehlt = 0. Er verändert das Dictionary nie. Für Verbraucher, die ein Ereignis mehrfach befragen; Schleifen
## über sehr viele Einträge (je Entity und Bild) lesen das Dictionary weiter direkt.

## Besitzer eines Ereignisses ohne `owner` (kein Spieler, auch nicht `NEUTRAL`).
const NO_OWNER := -99

## Das Ereignis selbst (nur lesen).
var data: Dictionary
## `Protocol.Event.*`
var type: StringName


func _init(event: Dictionary) -> void:
	data = event
	type = StringName(String(event.get("type", "")))


## Besitzer-Feld `key` (Standard `owner`) oder `NO_OWNER`, wenn es fehlt oder `null` ist.
func owner(key: String = "owner") -> int:
	var value: Variant = data.get(key)
	return NO_OWNER if value == null else int(value)


## Gehört das Feld `key` (Standard `owner`) dem Spieler `player`? (Fehlt es, nie.)
func is_owned_by(player: int, key: String = "owner") -> bool:
	return owner(key) == player


func x() -> float:
	return float(data.get("x", 0.0))


func y() -> float:
	return float(data.get("y", 0.0))


## Ort des Ereignisses in Tile-Koordinaten (fehlende Angaben zählen als 0).
func pos() -> Vector2:
	return Vector2(x(), y())


## Beliebiges Zahlenfeld (Standard 0).
func number(key: String) -> float:
	return float(data.get(key, 0.0))


## Beliebiges Textfeld (Standard leer oder `fallback`).
func text(key: String, fallback: String = "") -> String:
	return String(data.get(key, fallback))
