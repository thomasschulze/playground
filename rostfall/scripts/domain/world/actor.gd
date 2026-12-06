class_name Actor
extends RefCounted
## Basis für alles, was handelt: Spieler, Gegner, NPCs (src/world/entities.js, game/actor.js). Nur Daten.
## Felder heißen wie in JS, aber snake_case (maxHp → max_hp, lastKnown → last_known, aiCd → ai_cd).

var id := -1
var kind := "enemy"
var name := "?"
var x := 0
var y := 0
var hp := 10
var max_hp := 10
var level := 1
var speed := 100
var energy := 0.0
var armor := 0
var acc := 75.0
var dodge := 0
var crit := 5.0
var dmg: Array = [1, 2]
var range := 1
var element := "physisch"
var robot := false
var statuses: Array = []  # [{id, turns, power}]
var cooldowns := {}
var shield := 0.0
var facing := 1
var sprite := "raider"
# Gegner
var tpl := ""
var flying := false
var boss := false
var big := false
var state := "idle"
var last_known: Variant = null  # Vector2i oder null
var lost := 0
var pending: Variant = null  # {tiles: [Vector2i], ...} oder null
var home := Vector2i.ZERO
var ai_cd := 0
var minions := 0
var summoned := false
var stun_immune := 0
var enraged := false
var cd := {}  # Boss-Abklingzeiten {name: Züge}
var summoned_by := -1
# NPC
var npc := ""
var color := ""


var alive: bool:
	get:
		return hp > 0


func has_status(status_id: String) -> bool:
	for s in statuses:
		if s["id"] == status_id:
			return true
	return false


func get_status(status_id: String) -> Variant:
	for s in statuses:
		if s["id"] == status_id:
			return s
	return null
