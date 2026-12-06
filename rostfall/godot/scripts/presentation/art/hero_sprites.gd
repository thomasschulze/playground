class_name HeroSprites
extends RefCounted
## Texturen des Helden mit sichtbarer Ausrüstung: erzeugt sie über `HeroArt` und hält die letzten zwölf Aussehen im Cache
## (Schlüssel = Klasse + `HeroArt.hero_key`). Ersetzt die gebackenen Standard-Helden aus Phase 5.

const ClassTable = preload("res://scripts/data/classes.gd")
const MAX_CACHE := 12

var _cache := {}  # Schlüssel → {w, h, frames: {pose: Texture2D}, glow: {pose: Texture2D oder null}}
var builds := 0  ## Wie oft tatsächlich gezeichnet wurde (Tests, Diagnose)


## Bilddaten des Helden in der Form von `ArtAtlas.actor`.
func art_for(player: Player) -> Dictionary:
	var look: Dictionary = ClassTable.CLASSES[player.class_id]["look"]
	var key := "%s/%s" % [player.class_id, HeroArt.hero_key(look, player.equipment)]
	if not _cache.has(key):
		if _cache.size() >= MAX_CACHE:
			_cache.clear()
		_cache[key] = _build(HeroArt.hero_spec(look, player.equipment))
		builds += 1
	return _cache[key]


func _build(spec: Dictionary) -> Dictionary:
	var built := HeroArt.build_frames(spec)
	var frames := {}
	var glow := {}
	for pose: String in built["frames"]:
		frames[pose] = ImageTexture.create_from_image(built["frames"][pose])
		glow[pose] = _glow_texture(built["glow"][pose])
	return {"w": HeroArt.SIZE, "h": HeroArt.SIZE, "frames": frames, "glow": glow}


## Leuchtebene als Textur oder null, wenn nichts leuchtet.
static func _glow_texture(img: Image) -> Texture2D:
	var raw := img.get_data()
	for i in range(3, raw.size(), 4):
		if raw[i] != 0:
			return ImageTexture.create_from_image(img)
	return null
