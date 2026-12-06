class_name ItemDef
extends RefCounted
## Catalogue entry of a carryable item.

var id: String
var name: String
var look: String
## Glow colour of a resonator the machine core accepts; transparent for ordinary items.
var resonator_color := Color.TRANSPARENT


func _init(id_: String, name_: String, look_: String) -> void:
	id = id_
	name = name_
	look = look_


var is_resonator: bool:
	get: return resonator_color.a > 0.0


## Fluent marker for resonators; returns self.
func as_resonator(glow: Color) -> ItemDef:
	resonator_color = glow
	return self
