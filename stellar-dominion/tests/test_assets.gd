extends TestCase
## Gebackene Assets (Phase 4) müssen vollständig und mit den Daten-Tabellen konsistent sein.

const TEAMS := ["blue", "red", "orange", "purple", "green", "yellow"]
const CRYSTALS := ["cyan", "amber", "magenta", "gold", "lime", "violet"]


func test_unit_atlas_covers_every_unit_and_team() -> void:
	var atlas := SpriteAtlas.load_atlas("units")
	for type: String in UnitDefs.UNITS:
		var def: Dictionary = UnitDefs.UNITS[type]
		var move: String = def["move"]
		if move == "beast":
			continue
		for team in TEAMS:
			if move == "foot":
				check(atlas.has_frame("i/%s/%s/7/5" % [type, team]), "Infanterie %s/%s" % [type, team])
			else:
				for f in [0, 15]:
					check(atlas.has_frame("v/%s/%s/%d/2/0" % [type, team, f]), "Fahrzeug %s/%s/%d" % [type, team, f])
	for c in CRYSTALS:
		check(atlas.has_frame("v/harvester/blue/0/0/3/%s" % c), "Erntefahrzeug voll, Kristall %s" % c)
	check(bool(atlas.meta["hasTurret"]["tank"]), "Panzer hat Turm")
	var f: AtlasFrame = atlas.frame("v/tank/blue/0/0/0")
	check(f != null and f.size().x > 8 and f.size().y > 8, "Panzer-Sprite hat Größe")


func test_unreadable_atlas_is_empty_and_shows_the_placeholder() -> void:
	check(SpriteAtlas.load_atlas("units").loaded, "vorhandener Atlas ist geladen")
	var broken := SpriteAtlas.load_atlas("gibt_es_nicht")
	check(not broken.loaded, "fehlende Datei: Atlas bleibt leer (push_error statt assert)")
	check(not broken.has_frame("v/tank/blue/0/0/0"), "leerer Atlas hat keine Rahmen")
	check(broken.frame("v/tank/blue/0/0/0") == SpriteAtlas.placeholder(), "leerer Atlas liefert den Platzhalter")
	check_equal(broken.missing_keys(), ["v/tank/blue/0/0/0"], "der Platzhalter wird gemeldet")


func test_building_atlas_covers_every_building() -> void:
	var atlas := SpriteAtlas.load_atlas("buildings")
	for type: String in BuildingDefs.BUILDINGS:
		var def: Dictionary = BuildingDefs.BUILDINGS[type]
		for team in TEAMS:
			if def.get("wall", false):
				for mask in 16:
					check(atlas.has_frame("w/%s/%d/0" % [team, mask]), "Mauer %s/%d" % [team, mask])
			else:
				for state in ["0/1", "1/1", "0/0"]:
					check(atlas.has_frame("b/%s/%s/%s/cyan" % [type, team, state]), "Gebäude %s/%s/%s" % [type, team, state])
	var power := atlas.frame("b/power/blue/0/1/cyan")
	check(power.meta.has("anchors") and power.meta.has("lights"), "Gebäude-Meta (Anker, Lichter)")
	for head in ["turret", "rturret", "radar", "citadel"]:
		check(atlas.has_frame("h/%s/blue/0" % head), "Drehteil %s" % head)


func test_fx_atlas() -> void:
	var atlas := SpriteAtlas.load_atlas("fx")
	for size in range(1, 5):
		check(atlas.has_frame("e/%d/0" % size), "Explosion %d" % size)
	for t in ["shell", "rocket", "missile", "plasma"]:
		check(atlas.has_frame("p/%s/15" % t), "Projektil %s" % t)
	for c in CRYSTALS:
		check(atlas.has_frame("s/%s" % c) and atlas.has_frame("c/%s/3/3" % c), "Kristall %s" % c)
	check(atlas.frame("c/cyan/1/0").meta.has("tips"), "Kristall-Spitzen")
	check(atlas.has_frame("sm/10/dust_lava") and atlas.has_frame("sc/12/3"), "Rauch und Brandflecken")
	for f in 4:
		check(atlas.has_frame("bh/%d" % f) and atlas.has_frame("bm/%d" % f), "Bestie Frame %d" % f)


func test_icons_cursors_font() -> void:
	var icons := SpriteAtlas.load_atlas("icons")
	for item: String in UnitDefs.UNITS:
		check(icons.has_frame("%s/blue" % item), "Icon %s" % item)
	for item: String in BuildingDefs.BUILDINGS:
		check(icons.has_frame("%s/blue" % item), "Icon %s" % item)
	check_equal(icons.frame("tank/blue").size(), Vector2i(64, 40), "Icon 64×40")
	var cursors := SpriteAtlas.load_atlas("cursors")
	check(cursors.has_frame("default/0") and cursors.has_frame("scroll-nw/1"), "Cursor")
	var font: Dictionary = JSON.parse_string(FileAccess.get_file_as_string("res://assets/fonts/pixel_font.json"))
	check(font["glyphs"].has("A") and font["glyphs"].has("ä"), "Font: Buchstaben und Umlaute")
	check_equal(int(font["lineHeight"]), 10, "Font Zeilenhöhe")
	check(ResourceLoader.exists("res://assets/fonts/pixel_font.png"), "Font-Atlas")


func test_terrain_per_mission() -> void:
	for n in range(1, 9):
		var def := MissionDefs.mission_by_id(n)
		var dir := "res://assets/terrain/m%d" % n
		var meta: Dictionary = JSON.parse_string(FileAccess.get_file_as_string(dir + "/meta.json"))
		var size := int((def["mapSize"] as Array)[0]) if def["mapSize"] is Array else int(def["mapSize"])
		check_equal(int(meta["w"]), size, "M%d Kartenbreite" % n)
		check_equal(int(meta["width_px"]), size * Const.TILE, "M%d Pixelbreite" % n)
		check_equal(String(meta["biome"]), String(def["biome"]), "M%d Biom" % n)
		var base := load(dir + "/base.png") as Texture2D
		check(base != null and base.get_width() == size * Const.TILE, "M%d base.png" % n)
		check(ResourceLoader.exists(dir + "/minimap.png"), "M%d minimap.png" % n)
		var liquid: Variant = meta["liquidKind"]
		check_equal(ResourceLoader.exists(dir + "/liquid_mask.png"), liquid != null and liquid != "chasm", "M%d Flüssigkeitsmaske" % n)
	for kind in ["water", "lava", "acid"]:
		check(ResourceLoader.exists("res://assets/terrain/liquid_%s.png" % kind), "Flüssigkeit %s" % kind)


func test_backdrops_and_planet_references() -> void:
	for seed_key in ["3", "5", "11", "17", "21", "31", "41", "43", "51"]:
		var tex := load("res://assets/backdrops/star_%s.png" % seed_key) as Texture2D
		check(tex != null and tex.get_width() == 640 and tex.get_height() == 360, "Sternenfeld %s" % seed_key)
	for biome in ["desert", "ice", "jungle", "moon", "lava", "toxic", "ashen"]:
		check(FileAccess.file_exists("res://tests/golden/planets/%s_64.png" % biome), "Planeten-Referenz %s" % biome)
