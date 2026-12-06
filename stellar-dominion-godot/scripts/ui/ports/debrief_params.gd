class_name DebriefParams
extends RefCounted
## Szenenparameter der Nachbesprechung: Ergebnis einer Mission. Als Dictionary unterwegs (`to_dict`), von der Szene mit
## `from_dict` gelesen (Fehlermeldung statt Absturz bei fehlenden Schlüsseln).

const KEY_MISSION_ID := "missionId"
const KEY_WON := "won"
const KEY_STATS := "stats"
const KEY_RATING := "rating"
const KEY_TIME := "time"
const KEY_REASON := "reason"

const STAT_KEYS := ["unitsBuilt", "unitsLost", "unitsKilled", "buildingsBuilt", "buildingsLost", "buildingsKilled", "harvested"]

var mission_id: int
var won: bool
## Spielerstatistik der Sim (Schlüssel `STAT_KEYS`)
var stats: Dictionary
## 1..3 (`MissionRating`)
var rating: int
## Einsatzdauer in Sekunden
var time: float
## Verlustgrund ("" bei Sieg)
var reason: String


func _init(id: int, mission_won: bool, mission_stats: Dictionary, mission_rating: int, mission_time: float, loss_reason: String = "") -> void:
	mission_id = id
	won = mission_won
	stats = mission_stats
	rating = mission_rating
	time = mission_time
	reason = loss_reason


func to_dict() -> Dictionary:
	return { KEY_MISSION_ID: mission_id, KEY_WON: won, KEY_STATS: stats, KEY_RATING: rating, KEY_TIME: time, KEY_REASON: reason }


static func from_dict(params: Dictionary) -> DebriefParams:
	for key in [KEY_MISSION_ID, KEY_WON, KEY_STATS, KEY_RATING, KEY_TIME]:
		if not params.has(key):
			push_error("Nachbesprechung ohne Parameter %s: %s" % [key, params])
			return DebriefParams.new(MissionParams.FALLBACK_MISSION_ID, false, _empty_stats(), 1, 0.0)
	return DebriefParams.new(int(params[KEY_MISSION_ID]), bool(params[KEY_WON]), params[KEY_STATS], int(params[KEY_RATING]),
			float(params[KEY_TIME]), String(params.get(KEY_REASON, "")))


static func _empty_stats() -> Dictionary:
	var out := {}
	for key: String in STAT_KEYS:
		out[key] = 0
	return out
