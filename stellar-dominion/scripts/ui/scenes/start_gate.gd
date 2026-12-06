class_name StartGate
extends RefCounted
## Die „Taste drücken“-Sperre vor dem Titel (Web: der Browser gibt den Ton erst nach einer Eingabe frei). Sie wartet, bis der
## Titel sie mit `release` aufhebt; danach bleibt sie für die ganze Sitzung offen. Gehört den `Services`, die Szene schreibt nur über `release`.

var _waiting: bool


func _init(waiting: bool = false) -> void:
	_waiting = waiting


## Wartet der Titel noch auf eine Eingabe?
func is_waiting() -> bool:
	return _waiting


## Eingabe erfolgt: die Sperre ist aufgehoben.
func release() -> void:
	_waiting = false
