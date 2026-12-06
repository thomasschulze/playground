class_name ArtAtlas
extends RefCounted
## Gebackene Pixel-Art (assets/generated/art): lädt manifest.json und die vier Atlas-PNGs und liefert
## Regionen für Boden, Wände, Props, Akteure und Icons. Rein lesend, keine Szenenknoten.

const DIR := "res://assets/generated/art/"
const SPRITE_VARIANT_PROPS: Array[String] = ["baum", "busch", "fass", "wrack", "schrott", "trummer", "knochen", "kabel", "fels"]

var manifest: Dictionary = {}
var _textures := {}  # Atlasname → Texture2D
var _images := {}  # Atlasname → Image
var _regions := {}  # "atlas:x,y,w,h" → AtlasTexture
var _props := {}  # "type:sv" → Dictionary
var _actors := {}  # Sprite-Schlüssel → Dictionary
var _heroes := HeroSprites.new()


static func load_default() -> ArtAtlas:
	return ArtAtlas.new()


func _init() -> void:
	var f := FileAccess.open(DIR + "manifest.json", FileAccess.READ)
	assert(f != null, "manifest.json fehlt – node tools/godot/bake_art.mjs ausführen")
	manifest = JSON.parse_string(f.get_as_text())
	for key: String in manifest["atlases"]:
		_textures[key] = load(DIR + manifest["atlases"][key])


## Kompletter Atlas als Image (für Blits im Terrain-Baker). Wird gecacht.
func image(atlas_name: String = "tiles") -> Image:
	if not _images.has(atlas_name):
		var img: Image = (_textures[atlas_name] as Texture2D).get_image()
		if img.is_compressed():
			img.decompress()
		if img.get_format() != Image.FORMAT_RGBA8:
			img.convert(Image.FORMAT_RGBA8)
		_images[atlas_name] = img
	return _images[atlas_name]


func texture(atlas_name: String) -> Texture2D:
	return _textures[atlas_name]


func _rect(r: Array) -> Rect2i:
	return Rect2i(int(r[0]), int(r[1]), int(r[2]), int(r[3]))


## Region als AtlasTexture (gecacht); null, wenn der Rect-Eintrag fehlt.
func region(atlas_name: String, r: Variant) -> AtlasTexture:
	if r == null:
		return null
	var key := "%s:%d,%d,%d,%d" % [atlas_name, int(r[0]), int(r[1]), int(r[2]), int(r[3])]
	if not _regions.has(key):
		var at := AtlasTexture.new()
		at.atlas = _textures[atlas_name]
		at.region = Rect2(int(r[0]), int(r[1]), int(r[2]), int(r[3]))
		_regions[key] = at
	return _regions[key]


# --------------------------------------------------------------------------------- Gelände

## Quadrat der Bodenkachel im tiles-Atlas. Unbekannte Kachel-IDs verhalten sich wie Asphalt (wie FLOOR_FN in JS).
func floor_rect(tile: int, variant: int) -> Rect2i:
	var key := "%d:%d" % [tile, variant % 6]
	if not manifest["floors"].has(key):
		key = "1:%d" % (variant % 6)
	return _rect(manifest["floors"][key])


func wall_kind(tile: int) -> String:
	return String(manifest["wallKinds"].get(str(tile), "schutt"))


func front_rect(tile: int, variant: int) -> Rect2i:
	return _rect(manifest["fronts"]["%s:%d" % [wall_kind(tile), variant % 6]])


func top_rect(tile: int, variant: int) -> Rect2i:
	return _rect(manifest["tops"]["%s:%d" % [wall_kind(tile), variant % 4]])


## Server-LEDs je Wandvariante: Array von [x, y, phase].
func leds(variant: int) -> Array:
	return manifest["leds"].get(str(variant % 6), [])


# --------------------------------------------------------------------------------- Props

## {w, h, ground, fps, frames: Array[AtlasTexture], glow: Array (AtlasTexture oder null)}.
func prop(type: String, seed_id: int = 0) -> Dictionary:
	var sv := seed_id % 4 if SPRITE_VARIANT_PROPS.has(type) else 0
	var key := "%s:%d" % [type, sv]
	if not _props.has(key):
		var src: Dictionary = manifest["props"].get(key, manifest["props"]["fels:0"])
		var frames: Array = []
		for r in src["frames"]:
			frames.append(region("props", r))
		var glow: Array = []
		for r in src["glow"]:
			glow.append(region("props", r))
		_props[key] = {"w": int(src["w"]), "h": int(src["h"]), "ground": bool(src["ground"]), "fps": float(src["fps"]), "frames": frames, "glow": glow}
	return _props[key]


# --------------------------------------------------------------------------------- Akteure

## Gebackene Bilddaten zu einem Sprite-Schlüssel: {w, h, frames: {pose: Texture2D}, glow: {pose: Texture2D oder null}};
## Pose: idle0, idle1, walk0, walk1, attack. Für lebende Akteure `actor_art` benutzen (berücksichtigt die Heldenausrüstung).
func actor(sprite_key: String) -> Dictionary:
	if not _actors.has(sprite_key):
		var src: Dictionary = manifest["actors"].get(sprite_key, manifest["actors"]["raider"])
		var frames := {}
		var glow := {}
		for pose: String in src["frames"]:
			frames[pose] = region("actors", src["frames"][pose])
			glow[pose] = region("actors", src["glow"].get(pose))
		_actors[sprite_key] = {"w": int(src["w"]), "h": int(src["h"]), "frames": frames, "glow": glow}
	return _actors[sprite_key]


## Gebackener Standardheld einer Klasse (Titelbild, Klassenwahl) – ohne Ausrüstung.
func baked_hero(class_id: String) -> Dictionary:
	return actor("hero:%s" % class_id)


## Bilddaten eines Akteurs, gleiche Form wie `actor`: der Held wird mit seiner aktuellen Ausrüstung gezeichnet (gecacht),
## alle anderen kommen aus dem Atlas.
func actor_art(a: Actor) -> Dictionary:
	if a is Player:
		return _heroes.art_for(a)
	return actor(a.sprite)


## Wie oft ein Heldenaussehen tatsächlich gezeichnet wurde (Tests).
func hero_build_count() -> int:
	return _heroes.build_count


# --------------------------------------------------------------------------------- Icons

## Icon für ein Item (`item_icon` = Wert von item["icon"]) – null, wenn es keins gibt.
func item_icon(icon_name: String) -> AtlasTexture:
	return region("icons", manifest["icons"].get("item:" + icon_name))


func skill_icon(icon_name: String) -> AtlasTexture:
	return region("icons", manifest["icons"].get("skill:" + icon_name))


## Statussymbol (Kürzel aus iconUse.status, z. B. "fire").
func status_icon(status_id: String) -> AtlasTexture:
	var icon_name: String = manifest["iconUse"]["status"].get(status_id, "weak")
	return skill_icon(icon_name)
