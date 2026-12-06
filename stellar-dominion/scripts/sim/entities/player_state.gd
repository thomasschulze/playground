class_name PlayerState
extends RefCounted
## Spieler (Read-Model-Felder siehe CONTRACT.md).

var index: int
var player_name: String
var faction: String
var color: String
var is_human: bool
var team: int
var credits: float
var storage: float = 0.0
var power_produced: float = 0.0
var power_used: float = 0.0
var has_radar: bool = false
var defeated: bool = false
var fog: FogState
## Erlaubte Typen der Mission; `has_tech_list == false` = alles erlaubt
var tech: Dictionary = {}
var has_tech_list: bool = false
var income_mul: float = 1.0
## Kategorie → ProductionQueue
var queues: Dictionary = {}


func _init(n: int) -> void:
	fog = FogState.new(n)
	for c in Protocol.CATEGORIES:
		queues[c] = ProductionQueue.new()


func tech_allows(item: String) -> bool:
	return not has_tech_list or tech.has(item)
