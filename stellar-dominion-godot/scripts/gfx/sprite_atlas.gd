class_name SpriteAtlas
extends RefCounted
## Lädt einen gebackenen Atlas (`assets/<dir>/<name>.json` + PNG-Seiten) und liefert `AtlasFrame`s nach Schlüssel.
## Schlüsselschema siehe tools/bake/*_page.js, z. B. `v/tank/blue/3/0/0`, `b/power/red/0/1/cyan`, `e/2/4`.

const ATLAS_DIR := "res://assets/sprites"

var meta: Dictionary = {}
var _pages: Array[Texture2D] = []
var _frames: Dictionary = {}
var _cache: Dictionary = {}


static func load_atlas(atlas_name: String, dir: String = ATLAS_DIR) -> SpriteAtlas:
	var atlas := SpriteAtlas.new()
	var text := FileAccess.get_file_as_string("%s/%s.json" % [dir, atlas_name])
	var index: Variant = JSON.parse_string(text)
	assert(index is Dictionary, "Atlas nicht lesbar: %s" % atlas_name)
	var data: Dictionary = index
	for page: Dictionary in data["pages"]:
		atlas._pages.append(load("%s/%s" % [dir, page["file"]]) as Texture2D)
	atlas._frames = data["frames"]
	atlas.meta = data.get("meta", {})
	return atlas


func has_frame(key: String) -> bool:
	return _frames.has(key)


func keys() -> Array:
	return _frames.keys()


## Liefert den Rahmen oder `null`, wenn der Schlüssel fehlt.
func frame(key: String) -> AtlasFrame:
	var cached: Variant = _cache.get(key)
	if cached != null:
		return cached
	var f: Variant = _frames.get(key)
	if f == null:
		return null
	var row: Array = f
	var tex := AtlasTexture.new()
	tex.atlas = _pages[int(row[0])]
	tex.region = Rect2(float(row[1]), float(row[2]), float(row[3]), float(row[4]))
	var frame_meta: Dictionary = row[7] if row.size() > 7 else {}
	var result := AtlasFrame.new(tex, int(row[5]), int(row[6]), frame_meta)
	_cache[key] = result
	return result
