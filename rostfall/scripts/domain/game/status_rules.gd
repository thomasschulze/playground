class_name StatusRules
extends RefCounted
## Reine Statusregeln ohne Spielzustand: Tempo, Rüstung, Anzeigename (src/game/status.js). Von `Combat` und `Game.tick` genutzt.

const StatusTable = preload("res://scripts/data/status.gd")


static func speed_of(a: Actor) -> float:
	var s := float(a.speed)
	if a.has_status("verlangsamt"):
		s *= 0.6
	if a.has_status("hast"):
		s *= 1.4
	return s


static func eff_armor(a: Actor) -> float:
	var v := float(a.armor)
	if a.has_status("virus"):
		v *= 0.7
	if a.has_status("panzer"):
		v *= 1.4
	return v


static func status_name(id: String) -> String:
	return StatusTable.STATUS[id]["name"] if StatusTable.STATUS.has(id) else id
