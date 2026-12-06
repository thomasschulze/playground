extends TestCase
## Grafik-Hilfen: Hash/Bayer/Facing wertgleich zum JS, Pixel-Font-Maße, Minimap-Umrechnung, Paletten.
## (Rendering selbst ist headless nicht prüfbar; Planeten-Shader: tools/check_planets.sh.)


func test_hash_matches_js() -> void:
	check(absf(GfxMath.hash2(3, 5, 7) - 0.1859214676078409) < 1e-15, "hash2(3,5,7)")
	check(absf(GfxMath.hash2(-4, 9, 1) - 0.34256385010667145) < 1e-15, "hash2 mit negativem x")


func test_bayer_and_facing_match_js() -> void:
	check_equal(GfxMath.bayer(5, 6), 0.71875, "bayer(5,6)")
	check_equal(GfxMath.facing_index(0.3, 16), 1, "facing 0.3/16")
	check_equal(GfxMath.facing_index(-1.0, 16), 13, "facing -1/16")
	check_equal(GfxMath.facing_index(3.9, 8), 5, "facing 3.9/8")


func test_js_round_rounds_half_up() -> void:
	check_equal(GfxMath.js_round(2.5), 3, "2.5")
	check_equal(GfxMath.js_round(-2.5), -2, "-2.5")
	check_equal(GfxMath.js_round(1.49), 1, "1.49")


func test_pixel_font_measure() -> void:
	var font := PixelFont.new()
	check_equal(font.measure(""), 0, "leer")
	check_equal(font.measure("A"), 5, "ein Zeichen ohne Abstand")
	check_equal(font.measure("AI"), 5 + 1 + 3, "Breite mit 1 px Abstand")
	check_equal(font.measure("A A"), 5 + 1 + 3 + 5, "Leerzeichen = space_advance")
	check_equal(font.measure("A", 2), 10, "Skalierung")
	var lines := font.wrap_text("AAAA AAAA AAAA", 30)
	check(lines.size() >= 2, "Umbruch erzeugt mehrere Zeilen")
	for l in lines:
		check(font.measure(l) <= 30 or not l.contains(" "), "Zeile passt in die Breite")


func test_palette_complete() -> void:
	for biome in BiomeDefs.BIOMES:
		check(GfxPalette.BIOME_PALETTES.has(biome), "Biom-Palette %s" % biome)
		var pal: Dictionary = GfxPalette.BIOME_PALETTES[biome]
		for slot in ["ground", "rough", "rock", "mountain", "liquid"]:
			var n: int = pal[slot].size()
			check(n >= 1 and n <= PlanetSprite.RAMP_SLOTS, "%s.%s passt in %d Slots" % [biome, slot, PlanetSprite.RAMP_SLOTS])
		check(GfxPalette.CRYSTAL_RAMPS.has(BiomeDefs.BIOMES[biome]["resource"]), "Kristallrampe %s" % biome)


func test_planet_span() -> void:
	check_equal(PlanetSprite.span_for(64), 80, "64 px → 80")
	check_equal(PlanetSprite.span_for(34), 44, "34 px → 44")


func test_cursors_have_all_kinds_and_phases() -> void:
	var atlas := SpriteAtlas.load_atlas("cursors")
	check_equal(UiCursors.Kind.size(), 19, "19 Zeigerarten in UiCursors.Kind")
	var seen: Dictionary = {}
	for kind: UiCursors.Kind in UiCursors.Kind.values():
		var key := UiCursors.atlas_key(kind)
		check(not seen.has(key), "Atlas-Schlüssel %s ist eindeutig" % key)
		seen[key] = true
		for pulse in 2:
			check(atlas.has_frame("%s/%d" % [key, pulse]), "Cursor %s/%d" % [key, pulse])


func test_ui_palette_colors() -> void:
	check_equal(UiPainter.color_named("amber"), Color("#f2b544"), "amber")
	check_equal(UiPainter.color_named("edgeDark"), Color("#080a0e"), "edgeDark")


func test_ui_enums_and_font_defaults() -> void:
	var font := PixelFont.new()
	check(font.line_height > 0 and font.cell_h > 0 and font.space_advance > 0, "Font-Maße lesbar")
	check_equal(TextStyle.NO_SHADOW.a, 0.0, "kein Schatten = transparent")
	check_equal(UiPainter.STATE_TEXT_COLOR.a, 0.0, "Standard-Textfarbe = transparent")
	check(UiPainter.PanelStyle.size() == 5 and UiPainter.ButtonState.size() == 5, "Enum-Größen")


func test_smoke_tone_maps_to_unchanged_atlas_keys() -> void:
	var bank := SpriteBank.new()
	bank.set_biome("desert")
	check(bank.fx.has_frame("sm/3/smoke") and bank.fx.has_frame("sm/3/concrete") and bank.fx.has_frame("sm/3/dust_desert"), "Atlas-Schlüssel sm/r/ton")
	check(bank.smoke(3, SpriteBank.SmokeTone.SMOKE) == bank.fx.frame("sm/3/smoke"), "SMOKE")
	check(bank.smoke(3, SpriteBank.SmokeTone.CONCRETE) == bank.fx.frame("sm/3/concrete"), "CONCRETE")
	check(bank.smoke(3, SpriteBank.SmokeTone.DUST) == bank.fx.frame("sm/3/dust_desert"), "DUST nimmt die Biomfarbe")
	check_equal(bank.fx.missing_keys().size(), 0, "kein Platzhalter nötig")


func test_missing_atlas_key_gives_visible_placeholder_once() -> void:
	var atlas := SpriteAtlas.load_atlas("units")
	var a := atlas.frame("v/gibt/es/nicht")
	var b := atlas.frame("v/gibt/es/nicht")
	check(a != null and a == b, "Platzhalter statt null, immer derselbe")
	check_equal(a.size(), Vector2i(SpriteAtlas.PLACEHOLDER_SIZE, SpriteAtlas.PLACEHOLDER_SIZE), "8×8")
	var px := (a.texture.atlas as Texture2D).get_image().get_pixel(0, 0)
	check_equal(px, Color.MAGENTA, "magenta")
	check_equal(atlas.missing_keys(), ["v/gibt/es/nicht"], "einmal gemeldet")
	check(not atlas.has_frame("v/gibt/es/nicht"), "has_frame bleibt falsch")
	var real := atlas.frame(String(atlas.keys()[0]))
	check(real != a and atlas.missing_keys().size() == 1, "echte Rahmen bleiben unberührt")


func test_planet_factory_and_placement() -> void:
	var planet := PlanetSprite.create("lava", 40, PlanetOptions.with_seed(5))
	check_equal(planet.diameter, 40, "Durchmesser")
	check(planet.material != null, "sofort benutzbar (Shader gesetzt)")
	planet.place_at(Vector2(10, 20), 0.0)
	var span := float(PlanetSprite.span_for(40))
	check_equal(planet.position, Vector2(10, 20) + Vector2(span, span) / 2.0, "Position = Mitte des Bildes")
	check_equal(PlanetSprite.quantize_rotation(0.0), 0.0, "Drehung 0")
	check(absf(PlanetSprite.quantize_rotation(0.01) - 0.0) < 1e-9, "unter einem Schritt auf 0 gerastert")
	check(absf(PlanetSprite.quantize_rotation(TAU / 96.0) - TAU / 96.0) < 1e-9, "genau ein Schritt bleibt")
	planet.free()


func test_terrain_assets_for_every_mission() -> void:
	for id in 8:
		var mission_id := id + 1
		check(TerrainAssets.exists(mission_id), "Gelände m%d vorhanden" % mission_id)
		var t := TerrainAssets.load_mission(mission_id)
		if t == null:
			check(false, "m%d lädt" % mission_id)
			continue
		check(t.base != null and t.minimap_colors != null, "m%d: Basis und Minimap" % mission_id)
		check(GfxPalette.CRYSTAL_RAMPS.has(t.crystal_key) and BiomeDefs.BIOMES.has(t.biome_key), "m%d: Biom %s / Kristall %s" % [mission_id, t.biome_key, t.crystal_key])
		check_equal(t.has_liquid(), t.liquid_material != null, "m%d: Maske und Material gehören zusammen" % mission_id)
		check_equal(t.size_px(), Vector2i(t.minimap_colors.get_width() * Const.TILE, t.minimap_colors.get_height() * Const.TILE), "m%d: Pixelgröße = Kacheln × TILE" % mission_id)
	check(not TerrainAssets.exists(99), "unbekannte Mission")
	check_equal(TerrainAssets.directory_for(3), "res://assets/terrain/m3", "Ordner")
	check(TerrainAssets.load_mission(1).has_liquid() == false and TerrainAssets.load_mission(2).has_liquid(), "m1 ohne, m2 mit Flüssigkeit")


func test_world_view_is_usable_after_create() -> void:
	var sim := Sim.create_world(MissionDefs.mission_by_id(2), { Sim.OPT_DIFFICULTY: "normal", Sim.OPT_AI_FOR_HUMAN: false })
	var view := WorldView.create(sim, SpriteBank.new(), PixelFont.new())
	check(view.minimap != null and view.effects != null and view.get_child_count() == 5, "fünf Ebenen und Hilfsobjekte sofort da")
	check(BiomeDefs.BIOMES.has(view.biome_key), "Biom aus den Geländedaten")
	for i in 30:
		sim.step()
		for e in sim.drain_events():
			view.handle_event(e)
		view.advance(1.0 / 60.0)
	view.set_view(Rect2(0, 0, 496, 360))
	check(view.time > 0.4, "Zeit läuft über advance")
	view.free()


func test_unit_renderer_maps_drawer_names() -> void:
	var sim := Sim.create_world(MissionDefs.mission_by_id(1), { Sim.OPT_DIFFICULTY: "normal", Sim.OPT_AI_FOR_HUMAN: false })
	var ctx := RenderContext.new(sim, SpriteBank.new(), "cyan")
	var renderer := UnitRenderer.new(ctx)
	check(renderer.renderer_for(UnitVisuals.DRAWER_VEHICLE) is VehicleRenderer, "Fahrzeug")
	check(renderer.renderer_for(UnitVisuals.DRAWER_INFANTRY) is InfantryRenderer, "Infanterie")
	check(renderer.renderer_for(UnitVisuals.DRAWER_BEAST) is BeastRenderer, "Bestie")
	check(renderer.renderer_for("gibt_es_nicht") is VehicleRenderer, "unbekannter drawer fällt auf Fahrzeug zurück")
	check_equal(UnitVisuals.unit_visual("beast")["drawer"], UnitVisuals.DRAWER_BEAST, "Bestie nutzt den Bestienzeichner")
	for type: String in UnitDefs.UNITS:
		var move: String = (UnitDefs.UNITS[type] as Dictionary).get("move", "")
		if move == "foot":
			check_equal(UnitVisuals.unit_visual(type)["drawer"], UnitVisuals.DRAWER_INFANTRY, "%s: Fußtruppe nutzt den Infanteriezeichner" % type)


func test_render_context_colors_and_alliances() -> void:
	var sim := Sim.create_world(MissionDefs.mission_by_id(1), { Sim.OPT_DIFFICULTY: "normal", Sim.OPT_AI_FOR_HUMAN: false })
	var ctx := RenderContext.new(sim, SpriteBank.new(), "cyan")
	check_equal(ctx.color_name_of(0), sim.players[0].color, "Spielerfarbe")
	check_equal(ctx.color_name_of(Const.NEUTRAL), "yellow", "Neutrale gelb")
	check(ctx.is_friendly(0) and not ctx.is_friendly(Const.NEUTRAL), "eigene Einheiten freundlich, Neutrale nicht")
	check(not ctx.is_friendly(1), "Gegner nicht freundlich")


func test_minimap_layout_and_tile_lookup() -> void:
	var sim := Sim.create_world(MissionDefs.mission_by_id(1), { Sim.OPT_DIFFICULTY: "normal", Sim.OPT_AI_FOR_HUMAN: false })
	var terrain := TerrainAssets.load_mission(1)
	var minimap := Minimap.new(sim, terrain.minimap_colors, terrain.crystal_key)
	var rect := Rect2(100, 50, 120, 90)
	var l := minimap.layout_for(rect)
	var expected_scale := minf(rect.size.x / sim.map.w, rect.size.y / sim.map.h)
	check_equal(l.scale, expected_scale, "Maßstab = kleinere Seite")
	check_equal(l.size, Vector2i(floori(sim.map.w * expected_scale), floori(sim.map.h * expected_scale)), "Bildgröße")
	check(rect.encloses(l.image_rect()), "Kartenbild liegt im Rechteck")
	var mid := l.origin + Vector2(l.size) / 2.0
	var tile := minimap.to_tile(mid.x, mid.y, rect)
	check(tile != Minimap.NO_TILE and absf(tile.x - sim.map.w / 2.0) < 1.0, "Bildmitte = Kartenmitte")
	check_equal(minimap.to_tile(l.origin.x + 0.5, l.origin.y + 0.5, rect), Vector2(0.5 / l.scale, 0.5 / l.scale), "obere linke Ecke")
	check_equal(minimap.to_tile(l.origin.x - 1.0, l.origin.y, rect), Minimap.NO_TILE, "links außerhalb")
	check_equal(minimap.to_tile(l.origin.x, l.origin.y + float(l.size.y) + 4.0, rect), Minimap.NO_TILE, "unten außerhalb")


func test_planet_options_and_unknown_biome() -> void:
	var plain := PlanetSprite.create("jungle", 30)
	check_equal((plain.material as ShaderMaterial).get_shader_parameter("seed_value"), PlanetSprite.BIOME_SEEDS["jungle"], "ohne Optionen: Startwert des Bioms")
	check_equal((plain.material as ShaderMaterial).get_shader_parameter("clouds"), true, "Dschungel hat Wolken")
	plain.free()
	var options := PlanetOptions.with_seed(99)
	options.clouds = PlanetOptions.Clouds.OFF
	options.atmosphere = false
	var custom := PlanetSprite.create("jungle", 30, options)
	var m := custom.material as ShaderMaterial
	check(m.get_shader_parameter("seed_value") == 99 and m.get_shader_parameter("clouds") == false and m.get_shader_parameter("atmosphere") == false, "Optionen wirken")
	custom.free()
	var clouds_on := PlanetOptions.new()
	clouds_on.clouds = PlanetOptions.Clouds.ON
	var desert := PlanetSprite.create("desert", 30, clouds_on)
	check_equal((desert.material as ShaderMaterial).get_shader_parameter("clouds"), true, "Wolken erzwungen")
	desert.free()
	var unknown := PlanetSprite.create("gibt_es_nicht", 30)
	check_equal((unknown.material as ShaderMaterial).get_shader_parameter("seed_value"), PlanetSprite.BIOME_SEEDS["desert"], "unbekanntes Biom zeigt desert")
	unknown.free()
	check_equal(PlanetOptions.for_mission(5).seed_value, 65, "Planet einer Mission: Startwert mission_id * 13")
	check_equal(PlanetOptions.for_mission(1).seed_value, 13, "Mission 1: Startwert 13")
	check_equal(PlanetOptions.new().seed_value, PlanetOptions.USE_BIOME_SEED, "ohne Angabe gilt der Startwert des Bioms")


func test_unknown_ui_color_is_visible() -> void:
	check_equal(UiPainter.color_named("gibt_es_nicht"), UiPainter.UNKNOWN_COLOR, "unbekannte Farbe ist Magenta")
	check_equal(UiPainter.color_named("gibt_es_nicht"), Color.MAGENTA, "auch beim zweiten Mal")
	check_equal(UiPainter.color_named("amber"), Color("#f2b544"), "bekannte Farbe unverändert")
	check_equal(GfxPalette.team_color_of("gibt_es_nicht"), GfxPalette.team_color_of("blue"), "unbekannte Teamfarbe fällt auf Blau")


func test_effects_system_asks_can_decal() -> void:
	var asked: Array[Vector2] = []
	var allow: Array[bool] = [false]
	var can_decal := func(px: float, py: float) -> bool:
		asked.append(Vector2(px, py))
		return allow[0]
	var effects := EffectsSystem.new(SpriteBank.new(), PixelFont.new(), DecalLayer.new(64, 64), can_decal)
	effects.scorch(10.0, 12.0, 5.0)
	check_equal(asked, [Vector2(10, 12)] as Array[Vector2], "Brandfleck fragt nach")
	allow[0] = true
	effects.scorch(20.0, 22.0, 5.0)
	check_equal(asked.size(), 2, "auch bei erlaubtem Fleck")
	var open_world := EffectsSystem.new(SpriteBank.new(), PixelFont.new(), DecalLayer.new(64, 64))
	open_world.scorch(10.0, 12.0, 5.0)
	check(true, "ohne can_decal überall erlaubt (kein Absturz)")


func test_alliance_palette_matches_the_blue_ramp() -> void:
	check_equal(AlliancePalette.ring, Color("#163064"), "Rand")
	check_equal(AlliancePalette.flag_shadow, Color("#244f96"), "Fähnchenschatten")
	check_equal(AlliancePalette.body, Color("#3674c6"), "Planetenkörper")
	check_equal(AlliancePalette.flag, Color("#5c9ee8"), "Fähnchen")
	check_equal(AlliancePalette.label, Color("#a2cdfb"), "Beschriftung")
