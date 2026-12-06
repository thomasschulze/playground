class_name SpriteAtlas
extends RefCounted
## Lädt einen gebackenen Atlas (`assets/<dir>/<name>.json` + PNG-Seiten) und liefert `AtlasFrame`s nach Schlüssel.
## Schlüsselschema siehe tools/bake/*_page.js, z. B. `v/tank/blue/3/0/0`, `b/power/red/0/1/cyan`, `e/2/4`.
## Ein unbekannter Schlüssel ist ein Programmierfehler: `frame()` meldet ihn einmal je Schlüssel (`push_warning`) und liefert
## einen sichtbaren Platzhalter (magentafarbenes Quadrat) statt `null`, damit Zeichenaufrufe nie ins Leere laufen.

const ATLAS_DIR := "res://assets/sprites"
const PLACEHOLDER_SIZE := 8

## Metadaten des Atlas (`meta` der JSON-Datei, z. B. `hasTurret`, `turretLift`).
var meta: Dictionary = {}
## Konnten Index und alle Seiten geladen werden? Sonst ist der Atlas leer (jeder Schlüssel liefert den Platzhalter).
var loaded := false

var _atlas_name := ""
var _pages: Array[Texture2D] = []
var _frames: Dictionary = {}
var _cache: Dictionary = {}
var _missing := WarnOnce.new()
static var _placeholder: AtlasFrame


## Lädt `<dir>/<atlas_name>.json` samt Seitenbildern. Schlägt das fehl (Datei fehlt, kein gültiges JSON, Seite ist keine Textur),
## meldet `push_error` den Grund und der Atlas bleibt leer (`loaded == false`); er liefert dann nur den Platzhalter.
static func load_atlas(atlas_name: String, dir: String = ATLAS_DIR) -> SpriteAtlas:
	var atlas := SpriteAtlas.new()
	atlas._atlas_name = atlas_name
	var json_path := "%s/%s.json" % [dir, atlas_name]
	var index: Variant = JSON.parse_string(FileAccess.get_file_as_string(json_path))
	if not (index is Dictionary) or not (index as Dictionary).has("pages") or not (index as Dictionary).has("frames"):
		push_error("Sprite-Atlas '%s' nicht lesbar: %s" % [atlas_name, json_path])
		return atlas
	var data: Dictionary = index
	var pages: Array[Texture2D] = []
	for page: Dictionary in data["pages"]:
		var page_path := "%s/%s" % [dir, page["file"]]
		var texture := load(page_path) as Texture2D
		if texture == null:
			push_error("Sprite-Atlas '%s': Seite ist keine Textur: %s" % [atlas_name, page_path])
			return atlas
		pages.append(texture)
	atlas._pages = pages
	atlas._frames = data["frames"]
	atlas.meta = data.get("meta", {})
	atlas.loaded = true
	return atlas


## Der magentafarbene Ersatz-Rahmen für unbekannte Schlüssel (Anker in der Mitte, geteilt von allen Atlanten).
static func placeholder() -> AtlasFrame:
	if _placeholder == null:
		var img := Image.create(PLACEHOLDER_SIZE, PLACEHOLDER_SIZE, false, Image.FORMAT_RGBA8)
		img.fill(Color.MAGENTA)
		var tex := AtlasTexture.new()
		tex.atlas = ImageTexture.create_from_image(img)
		tex.region = Rect2(0, 0, PLACEHOLDER_SIZE, PLACEHOLDER_SIZE)
		_placeholder = AtlasFrame.new(tex, PLACEHOLDER_SIZE >> 1, PLACEHOLDER_SIZE >> 1, {})
	return _placeholder


func has_frame(key: String) -> bool:
	return _frames.has(key)


func keys() -> Array[String]:
	var out: Array[String] = []
	out.assign(_frames.keys())
	return out


## Schlüssel, die angefragt wurden, aber im Atlas fehlen (je einmal; für Tests und Diagnose).
func missing_keys() -> Array[String]:
	return _missing.keys()


## Liefert den Rahmen zum Schlüssel; fehlt er, den Platzhalter (und einmalig eine Warnung).
func frame(key: String) -> AtlasFrame:
	var cached: Variant = _cache.get(key)
	if cached != null:
		return cached
	var f: Variant = _frames.get(key)
	if f == null:
		return _missing_frame(key)
	var row: Array = f
	var tex := AtlasTexture.new()
	tex.atlas = _pages[int(row[0])]
	tex.region = Rect2(float(row[1]), float(row[2]), float(row[3]), float(row[4]))
	var frame_meta: Dictionary = row[7] if row.size() > 7 else {}
	var result := AtlasFrame.new(tex, int(row[5]), int(row[6]), frame_meta)
	_cache[key] = result
	return result


func _missing_frame(key: String) -> AtlasFrame:
	_missing.warn(key, "Sprite-Atlas '%s': unbekannter Schlüssel '%s' (Platzhalter gezeichnet)" % [_atlas_name, key])
	return placeholder()
