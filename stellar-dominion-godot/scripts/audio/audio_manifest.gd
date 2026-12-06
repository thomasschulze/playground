class_name AudioManifest
extends RefCounted
## Liest `assets/audio/manifest.json` (Schlüssel → Dateien, Pegel, Mix-Parameter) und
## `assets/audio/music/music.json` (Stems, Schleifen, Intensitäts-Schwellen), beide erzeugt von tools/bake/audio.mjs.

const ROOT := "res://assets/audio/"
const MANIFEST_PATH := ROOT + "manifest.json"
const MUSIC_META_PATH := ROOT + "music/music.json"

## SFX: Name → { gain, max_voices, variation, min_interval, sample_rate, files: [{ path, bytes, sha256, peak, rms, ... }] }
var sfx: Dictionary = {}
## Stimme: Schlüssel → { priority, cooldown, files: [{ text, path, ... }] }
var voice: Dictionary = {}
## Musik (Dateien und Pegel): Track → { stems: { name: { path, peak, rms, ... } }, mix_battle, mix_calm }
var music: Dictionary = {}
## Musik (Laufzeit-Metadaten): Track → { loop, bpm, bars, length_seconds, default_intensity, fade_seconds, stems: [{ name, file, gate? }] }
var music_meta: Dictionary = {}
var loaded := false
## Leer, solange `loaded`; sonst der Grund (mit den betroffenen Pfaden), z. B. „Audio-Manifest nicht lesbar: res://…“.
var load_error := ""


## Lädt die Standarddateien. Ein unlesbares Manifest meldet genau einmal `push_error` (Pfad im Text) und liefert ein
## Manifest mit `loaded == false` (der Audiodienst bleibt dann stumm statt abzustürzen).
static func load_default() -> AudioManifest:
	var m := AudioManifest.new()
	if not m.load_from(MANIFEST_PATH, MUSIC_META_PATH):
		push_error(m.load_error)
	return m


func load_from(manifest_path: String, music_path: String) -> bool:
	var data: Dictionary = _read_json(manifest_path)
	var meta: Dictionary = _read_json(music_path)
	sfx = data.get("sfx", {})
	voice = data.get("voice", {})
	music = data.get("music", {})
	music_meta = meta.get("tracks", {})
	loaded = not sfx.is_empty() and not music_meta.is_empty()
	var unreadable := PackedStringArray()
	if data.is_empty():
		unreadable.append(manifest_path)
	if meta.is_empty():
		unreadable.append(music_path)
	if loaded:
		load_error = ""
	elif not unreadable.is_empty():
		load_error = "Audio-Manifest nicht lesbar: %s" % ", ".join(unreadable)
	else:
		load_error = "Audio-Manifest nicht lesbar: keine Effekte/Tracks in %s und %s" % [manifest_path, music_path]
	return loaded


func has_sfx(sfx_name: String) -> bool:
	return sfx.has(sfx_name)


## Alle Dateien (res://-Pfade) eines Effekts; mehrere = Varianten.
func sfx_paths(sfx_name: String) -> PackedStringArray:
	var out := PackedStringArray()
	if not sfx.has(sfx_name):
		return out
	var entry: Dictionary = sfx[sfx_name]
	for f: Dictionary in entry["files"]:
		out.append(ROOT + String(f["path"]))
	return out


func sfx_entry(sfx_name: String) -> Dictionary:
	return sfx.get(sfx_name, {})


func has_track(key: String) -> bool:
	return music_meta.has(key)


func track_meta(key: String) -> Dictionary:
	return music_meta.get(key, {})


func track_keys() -> PackedStringArray:
	return PackedStringArray(music_meta.keys())


func voice_keys() -> PackedStringArray:
	return PackedStringArray(voice.keys())


## Gebackene Chirp-Datei zu einer Ansage (`text` wählt unter den Varianten); leer, wenn es keine gibt.
func voice_path(key: String, text: String) -> String:
	return String(_voice_file(key, text).get("path", ""))


## Verstärkung, die das Absenken der Quelle beim Bake ausgleicht (1 / scale).
func voice_gain(key: String, text: String) -> float:
	return 1.0 / maxf(float(_voice_file(key, text).get("scale", 1.0)), 0.01)


func _voice_file(key: String, text: String) -> Dictionary:
	if not voice.has(key):
		return {}
	var entry: Dictionary = voice[key]
	for f: Dictionary in entry["files"]:
		if String(f["text"]) == text:
			var out: Dictionary = f.duplicate()
			out["path"] = ROOT + String(f["path"])
			return out
	return {}


static func _read_json(path: String) -> Dictionary:
	if not FileAccess.file_exists(path):
		return {}
	var parsed: Variant = JSON.parse_string(FileAccess.get_file_as_string(path))
	return parsed if parsed is Dictionary else {}
