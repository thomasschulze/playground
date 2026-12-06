class_name UiAudioPort
extends RefCounted
## Schmale Klang-Schnittstelle der UI-Logik (ersetzt das `audio`-Objekt des JS). Die Basisklasse tut nichts; die Szene
## übergibt einen Adapter, der diese Aufrufe an den echten Audiodienst weiterreicht. Tests zeichnen die Aufrufe auf.


func ui_select() -> void:
	pass


func ui_click() -> void:
	pass


func ui_hover() -> void:
	pass


func ui_confirm() -> void:
	pass


func ui_error() -> void:
	pass


func ui_ack_move() -> void:
	pass


func ui_ack_attack() -> void:
	pass


## Ansagen-Schlüssel (z. B. "cannot_place", "cancelled").
func say_voice(_key: String) -> void:
	pass
