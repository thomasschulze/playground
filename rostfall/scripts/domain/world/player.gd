class_name Player
extends Actor
## Der Spieler: Klasse, Erfahrung, Attribute, Ausrüstung, Inventar (game/actor.js).

var class_id := "brecher"
var xp := 0
var points := 0  # freie Attributpunkte
var base := {}  # {str, agi, int, vit} (floats, +0,5 je Stufe möglich)
var equipment := {}  # slot → Item-Dictionary
var inventory: Array[Dictionary] = []
var gold := 0
var kills := {}
# Abgeleitete Werte (recalc_player)
var totals := {}
var spell: Array = [0, 0]
var weapon_cat := "melee"
var resting := false
var regen_acc := 0.0  # angesammelte natürliche Regeneration (Bruchteile von LP)


func _init() -> void:
	kind = "player"
	speed = 100
