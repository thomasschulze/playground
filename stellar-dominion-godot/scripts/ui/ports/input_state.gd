class_name InputState
extends RefCounted
## Abfragbarer Eingabezustand (JS: `InputRouter.pointer` / `.keys`): Zeigerposition in Spielpixeln und gehaltene Tasten.
## Der `InputMapper` pflegt ihn; der `GameController` liest ihn (Kantenscrollen, Pfeiltasten, Shift).

var x: float = 320.0
var y: float = 180.0
## Zeiger liegt im Spielfenster
var inside: bool = false
## `"mouse"` oder `"touch"`
var type: String = "mouse"
## Gehaltene Maustasten (Dictionary Tastenindex → true)
var buttons: Dictionary = {}
## Gehaltene Tasten nach Code im JS-Schema (`ArrowLeft`, `ShiftLeft`, `KeyS` …) als Menge
var keys: Dictionary = {}


func is_key_down(code: String) -> bool:
	return keys.has(code)


func set_key(code: String, held: bool) -> void:
	if held:
		keys[code] = true
	else:
		keys.erase(code)


func clear_held() -> void:
	keys.clear()
	buttons.clear()
