extends TestCase
## Phase 7: Held-Generator. Pixelweiser Vergleich mit den Referenzbildern aus der JS-Version (12 Ausrüstungskombinationen × 5 Posen,
## tests/golden/hero/*.png) mit ±2 je Kanal (Rundung von Uint8ClampedArray). Die Leuchtebene wird nicht pixelgenau verglichen
## (Blur-Näherung), sondern gegen die gebackenen NPC-Leuchtbilder auf Ähnlichkeit geprüft.

const ClassTable = preload("res://scripts/data/classes.gd")
const GOLDEN_DIR := "res://tests/golden/hero/"
const TOLERANCE := 2
const POSE_ORDER: Array[String] = ["idle0", "idle1", "walk0", "walk1", "attack"]


func _combos() -> Array:
	return JSON.parse_string(FileAccess.get_file_as_string(GOLDEN_DIR + "hero_combos.json"))


func _equipment(combo: Dictionary) -> Dictionary:
	var eq := {}
	for slot: String in combo["equipment"]:
		eq[slot] = {"icon": combo["equipment"][slot]}
	return eq


## Vergleicht zwei RGBA-Bilder; liefert {"max": größte Kanalabweichung, "bad": Pixel über der Toleranz}.
func _diff(a: Image, b: Image) -> Dictionary:
	var worst := 0
	var bad := 0
	for y in a.get_height():
		for x in a.get_width():
			var ca := a.get_pixel(x, y)
			var cb := b.get_pixel(x, y)
			if ca.a == 0.0 and cb.a == 0.0:
				continue
			var m := maxi(maxi(absi(roundi(ca.r * 255.0) - roundi(cb.r * 255.0)), absi(roundi(ca.g * 255.0) - roundi(cb.g * 255.0))),
				maxi(absi(roundi(ca.b * 255.0) - roundi(cb.b * 255.0)), absi(roundi(ca.a * 255.0) - roundi(cb.a * 255.0))))
			worst = maxi(worst, m)
			if m > TOLERANCE:
				bad += 1
	return {"max": worst, "bad": bad}


func test_hero_frames_match_golden_images() -> void:
	var combos := _combos()
	check_equal(combos.size(), 12, "12 Referenzkombinationen")
	for combo: Dictionary in combos:
		var look: Dictionary = ClassTable.CLASSES[combo["cls"]]["look"]
		var spec := HeroArt.hero_spec(look, _equipment(combo))
		var built := HeroArt.build_frames(spec)
		var strip := Image.create(32 * POSE_ORDER.size(), 32, false, Image.FORMAT_RGBA8)
		for i in POSE_ORDER.size():
			var f: Image = built["frames"][POSE_ORDER[i]]
			strip.blit_rect(f, Rect2i(0, 0, 32, 32), Vector2i(i * 32, 0))
		var golden := (load(GOLDEN_DIR + combo["name"] + ".png") as Texture2D).get_image()
		if golden.is_compressed():
			golden.decompress()
		golden.convert(Image.FORMAT_RGBA8)
		check_equal(golden.get_size(), strip.get_size(), "%s: Bildgröße" % combo["name"])
		var r := _diff(strip, golden)
		print("Golden %s: größte Abweichung %d, %d Pixel > ±%d" % [combo["name"], r["max"], r["bad"], TOLERANCE])
		check(r["bad"] == 0, "%s: %d Pixel weichen um mehr als ±%d ab (größte Abweichung %d)" % [combo["name"], r["bad"], TOLERANCE, r["max"]])


func test_npc_humans_match_baked_atlas() -> void:
	var atlas := ArtAtlas.new()
	for npc: String in HeroArt.NPC_LOOK:
		var built := HeroArt.build_frames(HeroArt.NPC_LOOK[npc])
		var baked: Dictionary = atlas.actor(npc)
		for pose: String in POSE_ORDER:
			var ref := (baked["frames"][pose] as AtlasTexture).get_image()
			ref.convert(Image.FORMAT_RGBA8)
			var r := _diff(built["frames"][pose], ref)
			check(r["bad"] == 0, "%s/%s: %d Pixel über Toleranz (max %d)" % [npc, pose, r["bad"], r["max"]])


func test_hero_key_and_spec_follow_equipment() -> void:
	var look: Dictionary = ClassTable.CLASSES["brecher"]["look"]
	var plain := HeroArt.hero_key(look, {})
	var armed := HeroArt.hero_key(look, {"weapon": {"icon": "axe"}, "feet": {"icon": "boots"}})
	check(plain != armed, "Schlüssel ändert sich mit der Ausrüstung")
	check_equal(HeroArt.hero_key(look, {"weapon": {"icon": "axe"}, "feet": {"icon": "boots"}}), armed, "Schlüssel ist stabil")
	var spec := HeroArt.hero_spec(look, {"weapon": {"icon": "axe"}, "body": {"icon": "coat"}, "head": {"icon": "hardhat"}})
	check_equal(spec["weapon"], {"type": "axe"}, "Waffe aus dem Icon")
	check_equal(spec["coat"], true, "Mantel")
	check_equal(spec["head"], "hardhat", "Helm")
	var hood: Dictionary = ClassTable.CLASSES["hacker"]["look"]
	check_equal(HeroArt.hero_spec(hood, {"head": {"icon": "moto"}})["hairStyle"], "short", "Kapuze weicht dem Helm")
	# Unbekannte Icons lassen den Standard stehen
	check_equal(HeroArt.hero_spec(look, {"weapon": {"icon": "mug"}})["weapon"], null, "Unbekannte Waffe: keine Darstellung")


func test_generation_time_is_acceptable() -> void:
	var look: Dictionary = ClassTable.CLASSES["spaeher"]["look"]
	var spec := HeroArt.hero_spec(look, {"weapon": {"icon": "railgun"}, "body": {"icon": "exo"}, "head": {"icon": "combathelm"}})
	var t0 := Time.get_ticks_msec()
	HeroArt.build_frames(spec)
	var ms := Time.get_ticks_msec() - t0
	print("Held-Generator: 5 Posen in %d ms" % ms)
	check(ms < 1500, "Held-Frames in %d ms (Grenze 1500)" % ms)


func test_equipment_change_is_visible_in_scene() -> void:
	var main: Node = (load("res://scripts/presentation/main.tscn") as PackedScene).instantiate()
	main.start_args = {"seed": "42", "class": "brecher", "save_path": "user://test_hero_save.json", "options_path": "user://test_hero_options.json"}
	tree.root.add_child(main)
	var g: Game = main.game
	var view: ActorView = main.world.entities.ensure_view(g.player)
	main.world._process(0.05)
	var before: Texture2D = view._body.texture
	var weapon_before: Variant = g.player.equipment.get("weapon")
	check(weapon_before != null, "Held startet mit Waffe")
	g.player.equipment["weapon"] = {"icon": "shockblade", "name": "Stromklinge"}
	g.player.equipment["body"] = {"icon": "exo", "name": "Exo"}
	main.world._process(0.05)
	check(view._body.texture != before, "Neue Ausrüstung ändert die Heldentextur")
	var builds: int = main.atlas.hero_build_count()
	main.world._process(0.05)
	main.world._process(0.05)
	check_equal(main.atlas.hero_build_count(), builds, "Gleiche Ausrüstung wird nicht neu gezeichnet (Cache)")
	main.queue_free()
	tree.root.remove_child(main)
	main.free()
	for p in ["user://test_hero_save.json", "user://test_hero_options.json"]:
		if FileAccess.file_exists(p):
			DirAccess.remove_absolute(p)


func test_hero_key_distinguishes_looks_and_colors() -> void:
	var a: Dictionary = ClassTable.CLASSES["brecher"]["look"]
	var b: Dictionary = ClassTable.CLASSES["spaeher"]["look"]
	check(HeroArt.hero_key(a, {}) != HeroArt.hero_key(b, {}), "Verschiedene Klassen → verschiedene Schlüssel")
	var tinted := a.duplicate()
	tinted["cloth"] = "#123456"
	check(HeroArt.hero_key(a, {}) != HeroArt.hero_key(tinted, {}), "Stofffarbe gehört zum Schlüssel")


func test_pixel_color_parsing() -> void:
	check_equal(PixelColor.hex("#fff"), Vector3(255, 255, 255), "Kurzform")
	check_equal(PixelColor.hex("#c8902a"), Vector3(200, 144, 42), "Langform")
	check_equal(PixelColor.hex(Color(1, 0, 0)), Vector3(255, 0, 0), "Godot-Farbe wird auf 0–255 skaliert")
	check_equal(PixelColor.hex(Vector3(1, 2, 3)), Vector3(1, 2, 3), "Vector3 bleibt unverändert")
	check_equal(PixelBuffer.round_to_byte(0.5), 0, "Halbe runden zur geraden Zahl (0,5 → 0)")
	check_equal(PixelBuffer.round_to_byte(1.5), 2, "1,5 → 2")
	check_equal(PixelBuffer.round_to_byte(2.5), 2, "2,5 → 2")
	check_equal(PixelBuffer.round_to_byte(300.0), 255, "Obergrenze")
	check_equal(PixelBuffer.round_to_byte(-4.0), 0, "Untergrenze")
