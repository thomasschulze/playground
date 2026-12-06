class_name ValueReadout
extends Label
## Live text bound to a game value (room.json "readouts"): shows StateView.value(value_key),
## or one element of it when `index` >= 0 (e.g. one keypad digit). The start value comes from content
## (GameContent.initial_values), so the room never needs to know a default.

var value_key := ""
var index := -1


func refresh(view: StateView) -> void:
	var v: Variant = view.value(value_key)
	if index >= 0 and v is Array:
		v = v[index] if index < v.size() else null
	text = "" if v == null else str(v)
