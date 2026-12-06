class_name MissionParams
extends RefCounted
## Szenenparameter von Briefing, Landung und Spiel: die Missions-Id. Auf dem Weg durch `SceneNavigator.go_to` ist es ein
## Dictionary (`{ "missionId": int }`); die Szene liest es mit `from_dict` und bekommt bei fehlendem Schlüssel eine Fehlermeldung
## statt eines Absturzes.

const KEY_MISSION_ID := "missionId"
## Ersatz bei fehlenden Parametern (nach der Fehlermeldung)
const FALLBACK_MISSION_ID := 1

var mission_id: int


func _init(id: int = FALLBACK_MISSION_ID) -> void:
	mission_id = id


## Parameter-Dictionary für `go_to`.
static func to_params(id: int) -> Dictionary:
	return { KEY_MISSION_ID: id }


static func from_dict(params: Dictionary) -> MissionParams:
	if not params.has(KEY_MISSION_ID):
		push_error("Szenenparameter ohne %s: %s" % [KEY_MISSION_ID, params])
		return MissionParams.new()
	return MissionParams.new(int(params[KEY_MISSION_ID]))
