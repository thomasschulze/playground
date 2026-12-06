class_name SliderSpec
extends RefCounted
## Beschreibung eines Lautstärke-Reglers im `OptionsPanel`: Beschriftung sowie Lese- und Schreibzugriff auf den Wert (0..1).

var label: String
## `() -> float`
var getter: Callable
## `(value: float) -> void`
var setter: Callable


func _init(slider_label: String, value_getter: Callable, value_setter: Callable) -> void:
	label = slider_label
	getter = value_getter
	setter = value_setter
