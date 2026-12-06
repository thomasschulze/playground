class_name MessageEntry
extends RefCounted
## Eine Zeile im `MessageLog`: Text, Art (`Protocol.MessageKind.*`), verbleibende Sekunden und die umbrochenen Zeilen.

var text: String
var kind: StringName
## Verbleibende Lebensdauer in Sekunden
var time_left: float
## Umbrochene Zeilen des Textes
var lines: PackedStringArray


func _init(message_text: String, message_kind: StringName, life: float, wrapped: PackedStringArray) -> void:
	text = message_text
	kind = message_kind
	time_left = life
	lines = wrapped


## Deckkraft (in Viertelstufen ausgeblendet, wie im JS-Original).
func alpha() -> float:
	return minf(1.0, floorf(minf(1.0, time_left) * 4.0 + 0.5) / 4.0)
