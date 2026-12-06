class_name BackParams
extends RefCounted
## Szenenparameter von Optionen, Steuerung und Abspann: die Szene, zu der „Zurück“ führt (Standard: Titel).

const KEY_BACK := "back"

var back: StringName


func _init(target: StringName = SceneNames.TITLE) -> void:
	back = target


static func to_params(target: StringName) -> Dictionary:
	return { KEY_BACK: target }


static func from_dict(params: Dictionary) -> BackParams:
	return BackParams.new(StringName(String(params.get(KEY_BACK, SceneNames.TITLE))))
