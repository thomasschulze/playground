class_name TerrainAssets
extends RefCounted
## Die gebackenen Geländedateien einer Mission (`assets/terrain/m<N>/`): `meta.json` (Biom, Kristallfarbe, Flüssigkeitsart),
## `base.png` (Gelände), `minimap.png` (Basisfarben der Minimap) und – nur auf Karten mit Flüssigkeit – `liquid_mask.png`,
## dazu das Flüssigkeits-Shadermaterial mit dem animierten Muster `assets/terrain/liquid_<art>.png`.
## Liefert nur Texturen/Material; Zeichnen und Animation bleiben bei `WorldView`.

const ROOT := "res://assets/terrain"
const LIQUID_SHADER := "res://scripts/gfx/world/shaders/liquid.gdshader"

var directory := ""
var biome_key := "desert"
var crystal_key := "cyan"
## Art der Flüssigkeit/Senke laut Karte (`"water"`, `"lava"`, `"acid"`, `"chasm"` …).
var liquid_kind := ""
var base: Texture2D
## Basisfarben der Minimap (ein Pixel je Kachel).
var minimap_colors: Image
## `null`, wenn die Karte keine animierte Flüssigkeit hat (z. B. Abgründe).
var liquid_mask: Texture2D = null
var liquid_material: ShaderMaterial = null


## Ordner der Geländedateien einer Mission.
static func directory_for(mission_id: int) -> String:
	return "%s/m%d" % [ROOT, mission_id]


## Gibt es die Pflichtdateien (`meta.json`, `base.png`, `minimap.png`) für die Mission?
static func exists(mission_id: int) -> bool:
	var dir := directory_for(mission_id)
	return FileAccess.file_exists(dir + "/meta.json") and ResourceLoader.exists(dir + "/base.png") \
		and ResourceLoader.exists(dir + "/minimap.png")


## Lädt die Geländedateien einer Mission; `null` (mit `push_error`), wenn sie fehlen oder `meta.json` unlesbar ist.
static func load_mission(mission_id: int) -> TerrainAssets:
	if not exists(mission_id):
		push_error("Geländedateien fehlen: %s" % directory_for(mission_id))
		return null
	var assets := TerrainAssets.new()
	assets._load(directory_for(mission_id))
	return assets


func has_liquid() -> bool:
	return liquid_mask != null


## Größe des Geländebilds in Pixeln.
func size_px() -> Vector2i:
	return Vector2i(base.get_width(), base.get_height())


func _load(dir: String) -> void:
	directory = dir
	var meta := _read_meta(dir + "/meta.json")
	crystal_key = String(meta["crystalKey"])
	biome_key = String(meta["biome"])
	liquid_kind = String(meta.get("liquidKind", ""))
	base = load(dir + "/base.png") as Texture2D
	minimap_colors = (load(dir + "/minimap.png") as Texture2D).get_image()
	if ResourceLoader.exists(dir + "/liquid_mask.png"):
		liquid_mask = load(dir + "/liquid_mask.png") as Texture2D
		liquid_material = ShaderMaterial.new()
		liquid_material.shader = load(LIQUID_SHADER) as Shader
		liquid_material.set_shader_parameter("pattern", load("%s/liquid_%s.png" % [ROOT, liquid_kind]))


static func _read_meta(path: String) -> Dictionary:
	var parsed: Variant = JSON.parse_string(FileAccess.get_file_as_string(path))
	if parsed is Dictionary:
		return parsed
	push_error("Gelände-Metadaten unlesbar: %s" % path)
	return { "crystalKey": "cyan", "biome": "desert" }
