class_name SettingsPort
extends RefCounted
## Was die UI von den Einstellungen braucht (JS: `SettingsPort`): typisierte Eigenschaften mit Prüfung gegen ein
## deklaratives `SCHEMA` und ein Änderungssignal. Die Basisklasse hält die Werte nur im Speicher (Testattrappe);
## `Settings` (app) erweitert sie um Dateispeicher. Beide verhalten sich bei Prüfung, unbekannten Schlüsseln und Signalen gleich.
##
## Die Schlüssel (`MASTER` …) sind zugleich die Dateischlüssel in `settings.cfg` (camelCase wie im JS). Der Zugriff über
## `get_value`/`set_value(Schlüssel)` ist für die Persistenz und generischen Code gedacht; die Szenen nutzen die Eigenschaften.

signal changed(key: String, value: Variant)

const MASTER := "master"
const MUSIC := "music"
const SFX := "sfx"
const VOICE := "voice"
const VOICE_ENABLED := "voiceEnabled"
const SCROLL_SPEED := "scrollSpeed"
const GAME_SPEED := "gameSpeed"
const DIFFICULTY := "difficulty"
const EDGE_SCROLL := "edgeScroll"

## Je Schlüssel: `default` (bestimmt den Typ), bei Zahlen `min`/`max` oder `allowed` (erlaubte Werte), bei Zeichenketten `allowed`.
## Die Lautstärke-Standardwerte entsprechen `Volumes.DEFAULT_*` (die Tests prüfen das; ui darf `audio` nicht kennen).
static var SCHEMA: Dictionary = _build_schema()

var _values: Dictionary = {}

## Lautstärken (linear 0..1)
var master: float:
	get:
		return _values[MASTER]
	set(value):
		set_value(MASTER, value)
var music: float:
	get:
		return _values[MUSIC]
	set(value):
		set_value(MUSIC, value)
var sfx: float:
	get:
		return _values[SFX]
	set(value):
		set_value(SFX, value)
var voice: float:
	get:
		return _values[VOICE]
	set(value):
		set_value(VOICE, value)
var voice_enabled: bool:
	get:
		return _values[VOICE_ENABLED]
	set(value):
		set_value(VOICE_ENABLED, value)
## Scrolltempo-Faktor 0,5 .. 2
var scroll_speed: float:
	get:
		return _values[SCROLL_SPEED]
	set(value):
		set_value(SCROLL_SPEED, value)
## Spieltempo, einer von `OptionDefs.GAME_SPEEDS`
var game_speed: float:
	get:
		return _values[GAME_SPEED]
	set(value):
		set_value(GAME_SPEED, value)
## Schlüssel aus `OptionDefs.DIFFICULTIES`
var difficulty: String:
	get:
		return _values[DIFFICULTY]
	set(value):
		set_value(DIFFICULTY, value)
var edge_scroll: bool:
	get:
		return _values[EDGE_SCROLL]
	set(value):
		set_value(EDGE_SCROLL, value)


func _init() -> void:
	for key: String in SCHEMA:
		_values[key] = SCHEMA[key]["default"]


static func _build_schema() -> Dictionary:
	var difficulty_keys: Array[String] = []
	for d: Dictionary in OptionDefs.DIFFICULTIES:
		difficulty_keys.append(String(d["key"]))
	return {
		MASTER: { "default": 0.8, "min": 0.0, "max": 1.0 },
		MUSIC: { "default": 0.6, "min": 0.0, "max": 1.0 },
		SFX: { "default": 0.8, "min": 0.0, "max": 1.0 },
		VOICE: { "default": 0.9, "min": 0.0, "max": 1.0 },
		VOICE_ENABLED: { "default": true },
		SCROLL_SPEED: { "default": 1.0, "min": 0.5, "max": 2.0 },
		GAME_SPEED: { "default": 1.0, "allowed": OptionDefs.GAME_SPEEDS },
		DIFFICULTY: { "default": "normal", "allowed": difficulty_keys },
		EDGE_SCROLL: { "default": true },
	}


static func is_known_key(key: String) -> bool:
	return SCHEMA.has(key)


## Wert zu einem Schlüssel; unbekannte Schlüssel sind ein Programmierfehler (wie im JS) und liefern `null`.
func get_value(key: String) -> Variant:
	if not SCHEMA.has(key):
		push_error("Unbekannte Einstellung: %s" % key)
		return null
	return _values[key]


## Setzt einen Wert (geprüft gegen das Schema); meldet `changed` nur bei echter Änderung. Zahlen außerhalb des Bereichs
## werden geklemmt; ein ungültiger Wert (falscher Typ, nicht erlaubt) meldet `push_warning` und lässt den bisherigen Wert stehen.
func set_value(key: String, value: Variant) -> void:
	if not SCHEMA.has(key):
		push_error("Unbekannte Einstellung: %s" % key)
		return
	var coerced: Variant = try_coerce(key, value)
	if coerced == null:
		push_warning("Einstellung %s: ungültiger Wert %s wird ignoriert (bleibt %s)" % [key, str(value), str(_values[key])])
		return
	if _values[key] == coerced:
		return
	_values[key] = coerced
	_persist()
	changed.emit(key, coerced)


## Setzt alles auf die Standardwerte zurück.
func reset_to_defaults() -> void:
	for key: String in SCHEMA:
		set_value(key, SCHEMA[key]["default"])


## Spieltempo eine Stufe schneller (+1) oder langsamer (-1); liefert das neue Tempo.
func step_game_speed(direction: int) -> float:
	var speeds: Array = SCHEMA[GAME_SPEED]["allowed"]
	var i := speeds.find(game_speed)
	if i < 0:
		i = speeds.find(1.0)
	game_speed = speeds[clampi(i + direction, 0, speeds.size() - 1)]
	return game_speed


## Zwingt einen Wert in den Typ des Standardwerts und in den erlaubten Bereich. Ungültige Eingaben (falscher Typ, nicht
## erlaubter Wert) ergeben `null`; Zahlen außerhalb von min/max werden geklemmt. Ein unbekannter Schlüssel ist ein Programmierfehler.
static func try_coerce(key: String, value: Variant) -> Variant:
	if not SCHEMA.has(key):
		push_error("Unbekannte Einstellung: %s" % key)
		return null
	var spec: Dictionary = SCHEMA[key]
	var allowed: Array = spec.get("allowed", [])
	match typeof(spec["default"]):
		TYPE_BOOL:
			return value if typeof(value) == TYPE_BOOL else null
		TYPE_FLOAT:
			if typeof(value) != TYPE_FLOAT and typeof(value) != TYPE_INT:
				return null
			var number := float(value)
			if not allowed.is_empty():
				return number if allowed.has(number) else null
			return clampf(number, float(spec["min"]), float(spec["max"]))
		TYPE_STRING:
			if not allowed.is_empty():
				return value if allowed.has(value) else null
			return str(value)
	return null


## Wie `try_coerce`, aber ungültige Eingaben ergeben den Standardwert (für das Laden gespeicherter Werte). Unbekannter Schlüssel: `null`.
static func coerce(key: String, value: Variant) -> Variant:
	var coerced: Variant = try_coerce(key, value)
	if coerced == null and SCHEMA.has(key):
		return SCHEMA[key]["default"]
	return coerced


## Haken für Unterklassen: wird nach jeder echten Änderung vor dem Signal aufgerufen (Dateispeicher).
func _persist() -> void:
	pass
