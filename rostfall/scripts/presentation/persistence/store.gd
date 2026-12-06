class_name Store
extends RefCounted
## Persistenz (src/ui/store.js): Spielstand als Datei, Export-/Import-Code und Optionen. Das Spielstandformat steckt im SaveCodec;
## der Store kennt nur Dateien und Pfade. Pfade sind einstellbar, damit Tests nicht den echten Spielstand berühren.

const SAVE_PATH := "user://rostfall_save.json"
const OPTIONS_PATH := "user://rostfall_options.json"
## Grafik: display 0 Fenster / 1 Vollbild, resolution = Index in DisplaySettings.WINDOW_SIZES, ui_size = Index in UI_SIZES,
## zoom 0 Auto / 1–3 = Weltzoom 2×–4×.
const DEFAULT_OPTIONS := {"sfx": 0.6, "music": 0.35, "mute": false, "reduced": false, "display": 0, "resolution": 0, "vsync": true, "ui_size": 2, "zoom": 0}

var _game: Game
var _save_path: String
var _options_path: String
var _scope := SignalScope.new()


func _init(game: Game, save_path: String = SAVE_PATH, options_path: String = OPTIONS_PATH) -> void:
	_game = game
	_save_path = save_path
	_options_path = options_path


## Speichert automatisch bei den Spielereignissen `save` und `autosave` (nur im Spielmodus, siehe `save`).
func bind_events() -> void:
	_scope.bind(_game.events.save, func(_p: Dictionary) -> void: save())
	_scope.bind(_game.events.autosave, func(_p: Dictionary) -> void: save())


func unbind_events() -> void:
	_scope.release()


func has_save() -> bool:
	return FileAccess.file_exists(_save_path)


## Schreibt den Spielstand. Nur im Spielmodus (nach dem Tod oder im Titel gibt es nichts Sinnvolles zu sichern).
func save() -> bool:
	if _game.player == null or _game.mode != Game.MODE_PLAY:
		return false
	return _write(_save_path, SaveCodec.to_json(SaveCodec.serialize(_game)))


## Lädt den letzten Spielstand. Liefert `SaveCodec.OK` ("") oder die Fehlermeldung; bei Fehlern bleibt das Spiel unverändert.
func load_save() -> String:
	if not has_save():
		return "Kein Spielstand vorhanden."
	var data: Variant = SaveCodec.parse_json(FileAccess.get_file_as_string(_save_path))
	if data == null:
		return "Der Spielstand ist beschädigt."
	return SaveCodec.load_into(_game, data)


func export_code() -> String:
	return SaveCodec.encode(SaveCodec.serialize(_game))


## Liest einen Export-Code (auch aus der JS-Version). Liefert `SaveCodec.OK` oder die Fehlermeldung.
func import_code(code: String) -> String:
	var data: Variant = SaveCodec.decode(code)
	if data == null:
		return "Der Code ist ungültig."
	return SaveCodec.load_into(_game, data)


## Gespeicherte Optionen, fehlende Schlüssel mit Standardwerten aufgefüllt.
func options() -> Dictionary:
	var out := DEFAULT_OPTIONS.duplicate()
	if FileAccess.file_exists(_options_path):
		var json := JSON.new()
		var parsed: Variant = json.data if json.parse(FileAccess.get_file_as_string(_options_path)) == OK else null
		if parsed is Dictionary:
			for k: String in DEFAULT_OPTIONS:
				if parsed.has(k) and typeof(parsed[k]) == typeof(DEFAULT_OPTIONS[k]):
					out[k] = parsed[k]
				elif parsed.has(k) and DEFAULT_OPTIONS[k] is float and parsed[k] is int:
					out[k] = float(parsed[k])
				elif parsed.has(k) and DEFAULT_OPTIONS[k] is int and parsed[k] is float and parsed[k] == floorf(parsed[k]):
					out[k] = int(parsed[k])  # JSON kennt nur Zahlen: ganze Werte kommen als float zurück
	return out


func save_options(o: Dictionary) -> bool:
	return _write(_options_path, JSON.stringify(o))


## Schreibt zuerst in eine Nebendatei und benennt sie dann um, damit ein Absturz mitten im Schreiben den alten Stand nicht zerstört.
static func _write(path: String, text: String) -> bool:
	var tmp := path + ".tmp"
	var f := FileAccess.open(tmp, FileAccess.WRITE)
	if f == null:
		return false
	f.store_string(text)
	f.close()
	return DirAccess.rename_absolute(tmp, path) == OK
