class_name Settings
extends SettingsPort
## Spielereinstellungen: Lautstärken, Ansage, Scroll- und Spieltempo, Schwierigkeit (Port von app/Settings.js).
## Gespeichert als ConfigFile (Standard `user://settings.cfg`, Pfad für Tests überschreibbar). Änderungen melden sich über
## das Signal `changed(key, value)`, damit Audio und Co. sie übernehmen können.

const DEFAULT_PATH := "user://settings.cfg"
const SECTION := "settings"

## Standardwerte (Schlüssel wie im JS); die Lautstärken stammen aus `Volumes` (einzige Quelle).
const DEFAULTS := {
	"master": Volumes.DEFAULT_MASTER,
	"music": Volumes.DEFAULT_MUSIC,
	"sfx": Volumes.DEFAULT_SFX,
	"voice": Volumes.DEFAULT_VOICE,
	"voiceEnabled": true,
	"scrollSpeed": 1.0, ## Faktor 0.5 .. 2
	"gameSpeed": 1.0, ## einer von OptionDefs.GAME_SPEEDS
	"difficulty": "normal",
	"edgeScroll": true,
}

var path: String
## Wurden die Werte beim letzten Speichern wirklich geschrieben?
var persistent: bool = true


func _init(config_path: String = DEFAULT_PATH) -> void:
	path = config_path
	_values = DEFAULTS.duplicate()
	_load()


## Unbekannte Schlüssel sind ein Programmierfehler (wie im JS) und liefern `null`.
func get_value(key: String) -> Variant:
	if not DEFAULTS.has(key):
		push_error("Unbekannte Einstellung: %s" % key)
		return null
	return _values[key]


func set_value(key: String, value: Variant) -> void:
	if not DEFAULTS.has(key):
		push_error("Unbekannte Einstellung: %s" % key)
		return
	var coerced: Variant = _coerce(key, value)
	if _values[key] == coerced:
		return
	_values[key] = coerced
	_save()
	changed.emit(key, coerced)


## Setzt alles auf die Standardwerte zurück.
func reset_to_defaults() -> void:
	for key: String in DEFAULTS:
		set_value(key, DEFAULTS[key])


## Wert in den Typ des Standardwerts zwingen; ungültige Eingaben ergeben den Standardwert.
static func _coerce(key: String, value: Variant) -> Variant:
	var fallback: Variant = DEFAULTS[key]
	match typeof(fallback):
		TYPE_BOOL:
			return bool(value) if typeof(value) == TYPE_BOOL else fallback
		TYPE_FLOAT:
			if typeof(value) != TYPE_FLOAT and typeof(value) != TYPE_INT:
				return fallback
			var f := float(value)
			if key == "gameSpeed":
				return f if OptionDefs.GAME_SPEEDS.has(f) else fallback
			if key == "scrollSpeed":
				return clampf(f, 0.5, 2.0)
			return clampf(f, 0.0, 1.0)
		TYPE_STRING:
			if key == "difficulty":
				for d: Dictionary in OptionDefs.DIFFICULTIES:
					if d["key"] == value:
						return value
				return fallback
			return str(value)
	return fallback


func _load() -> void:
	var cfg := ConfigFile.new()
	if cfg.load(path) != OK:
		return
	for key: String in DEFAULTS:
		if cfg.has_section_key(SECTION, key):
			_values[key] = _coerce(key, cfg.get_value(SECTION, key))


func _save() -> void:
	var cfg := ConfigFile.new()
	for key: String in DEFAULTS:
		cfg.set_value(SECTION, key, _values[key])
	persistent = cfg.save(path) == OK
