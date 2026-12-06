class_name CampaignProgress
extends ProgressPort
## Kampagnenfortschritt: welche Planeten erobert und welche Missionen freigeschaltet sind (Port von
## app/CampaignProgress.js). Gespeichert als ConfigFile (Standard `user://progress.cfg`, Pfad überschreibbar).

const DEFAULT_PATH := "user://progress.cfg"

var path: String
## Wurde beim letzten Speichern wirklich geschrieben?
var last_save_succeeded: bool = true

var _ids: Array[int]
## Menge erorberter Missions-Ids (Dictionary id → true)
var _conquered: Dictionary = {}
var _unlocked: int
## Beste Bewertung je Mission (Dictionary id → Sterne)
var _best: Dictionary = {}


## `mission_ids`: Kampagnenreihenfolge.
func _init(mission_ids: Array[int], config_path: String = DEFAULT_PATH) -> void:
	path = config_path
	_ids = mission_ids
	_unlocked = mission_ids[0]
	_load()


## Die am weitesten freigeschaltete Mission der Kampagnenreihenfolge.
func highest_unlocked_id() -> int:
	return _unlocked


## Hat der Spieler begonnen (mehr als die erste Mission freigeschaltet oder erobert)?
func has_started() -> bool:
	return not _conquered.is_empty() or _unlocked != _ids[0]


func is_complete() -> bool:
	for id in _ids:
		if not _conquered.has(id):
			return false
	return true


func is_unlocked(id: int) -> bool:
	var index := _ids.find(id)
	return index >= 0 and index <= _ids.find(_unlocked)


func is_conquered(id: int) -> bool:
	return _conquered.has(id)


func best_rating(id: int) -> int:
	return int(_best.get(id, 0))


## Erste freigeschaltete, noch nicht eroberte Mission (das aktuelle Ziel).
func next_mission_id() -> int:
	for id in _ids:
		if is_unlocked(id) and not _conquered.has(id):
			return id
	return _unlocked


## Markiert eine Mission als gewonnen und schaltet die nächste frei.
func conquer(id: int, rating: int) -> void:
	_conquered[id] = true
	_best[id] = maxi(int(_best.get(id, 0)), rating)
	var next_index := _ids.find(id) + 1
	if next_index > 0 and next_index < _ids.size() and next_index > _ids.find(_unlocked):
		_unlocked = _ids[next_index]
	_save()


## Missionscodes: alle Missionen vor `id` gelten als erobert, `id` ist freigeschaltet.
func conquer_up_to(id: int) -> void:
	var idx := _ids.find(id)
	if idx < 0:
		return
	for i in idx:
		_conquered[_ids[i]] = true
	if idx > _ids.find(_unlocked):
		_unlocked = id
	_save()


## 6-stelliger Code, der Mission `id` freischaltet (steht im Briefing).
func code_for(id: int) -> String:
	return MissionCodes.code_for_mission(id)


## Löst einen Missionscode ein. Liefert die freigeschaltete Mission oder `NO_MISSION`.
func try_redeem_code(code: String) -> int:
	var id := MissionCodes.mission_for_code(code, _ids)
	if id == NO_MISSION:
		return NO_MISSION
	conquer_up_to(id)
	return id


func reset() -> void:
	_conquered.clear()
	_unlocked = _ids[0]
	_best = {}
	_save()


func _load() -> void:
	var cfg := ConfigFile.new()
	if cfg.load(path) != OK:
		return
	var saved: Array = cfg.get_value("progress", "conquered", [])
	for id: Variant in saved:
		if typeof(id) == TYPE_INT and _ids.has(int(id)):
			_conquered[int(id)] = true
	var unlocked: Variant = cfg.get_value("progress", "unlocked", _ids[0])
	if typeof(unlocked) == TYPE_INT and _ids.has(int(unlocked)):
		_unlocked = int(unlocked)
	for key in cfg.get_section_keys("best") if cfg.has_section("best") else PackedStringArray():
		if key.is_valid_int():
			_best[int(key)] = int(cfg.get_value("best", key))


func _save() -> void:
	var cfg := ConfigFile.new()
	var conquered: Array = _conquered.keys()
	cfg.set_value("progress", "conquered", conquered)
	cfg.set_value("progress", "unlocked", _unlocked)
	for id: int in _best:
		cfg.set_value("best", str(id), _best[id])
	last_save_succeeded = cfg.save(path) == OK
