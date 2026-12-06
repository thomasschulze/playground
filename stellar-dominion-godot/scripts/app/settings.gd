class_name Settings
extends SettingsPort
## Spielereinstellungen mit Dateispeicher (Port von app/Settings.js): Werte, Schema und Prüfung stehen in `SettingsPort`;
## hier kommen das Laden und Speichern als ConfigFile dazu (Standard `user://settings.cfg`, Pfad für Tests überschreibbar).
## Änderungen melden sich über das Signal `changed(key, value)`, damit Audio und Co. sie übernehmen können.

const DEFAULT_PATH := "user://settings.cfg"
const SECTION := "settings"

var path: String
## Wurden die Werte beim letzten Speichern wirklich geschrieben?
var last_save_succeeded: bool = true


func _init(config_path: String = DEFAULT_PATH) -> void:
	super._init()
	path = config_path
	_load()


func _persist() -> void:
	var cfg := ConfigFile.new()
	for key: String in SCHEMA:
		cfg.set_value(SECTION, key, _values[key])
	last_save_succeeded = cfg.save(path) == OK


func _load() -> void:
	var cfg := ConfigFile.new()
	if cfg.load(path) != OK:
		return
	for key: String in SCHEMA:
		if cfg.has_section_key(SECTION, key):
			_values[key] = coerce(key, cfg.get_value(SECTION, key))
