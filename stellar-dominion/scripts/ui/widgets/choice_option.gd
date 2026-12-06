class_name ChoiceOption
extends RefCounted
## Ein Eintrag einer `UiChoice`: Anzeigetext und der Wert, den der Setter bekommt.

var label: String
var value: Variant


func _init(option_label: String, option_value: Variant) -> void:
	label = option_label
	value = option_value
