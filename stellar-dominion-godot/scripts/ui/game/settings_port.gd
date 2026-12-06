class_name SettingsPort
extends RefCounted
## Was die UI von den Einstellungen braucht (JS: `SettingsPort`). Einfache Ablage im Speicher mit Änderungssignal;
## `Settings` (app) erweitert sie um Standardwerte, Prüfung und Dateispeicher. Schlüssel wie im JS (camelCase):
## master, music, sfx, voice, voiceEnabled, scrollSpeed, gameSpeed, difficulty, edgeScroll.

signal changed(key: String, value: Variant)

var _values: Dictionary = {}


func has_key(key: String) -> bool:
	return _values.has(key)


## Wert oder `null`, wenn unbekannt.
func get_value(key: String) -> Variant:
	return _values.get(key)


func set_value(key: String, value: Variant) -> void:
	if _values.has(key) and _values[key] == value:
		return
	_values[key] = value
	changed.emit(key, value)


## Spieltempo eine Stufe schneller (+1) oder langsamer (-1); liefert das neue Tempo.
func step_game_speed(direction: int) -> float:
	var speeds: Array = OptionDefs.GAME_SPEEDS
	var current: Variant = get_value("gameSpeed")
	var i := speeds.find(float(current)) if current != null else speeds.find(1.0)
	var next: float = speeds[clampi(i + direction, 0, speeds.size() - 1)]
	set_value("gameSpeed", next)
	return next
