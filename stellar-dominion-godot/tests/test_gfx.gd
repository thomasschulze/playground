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
	var kinds: Array = (UiCursors.Kind as GDScript).get_script_constant_map().values()
	check_equal(kinds.size(), 19, "19 Zeigerarten in UiCursors.Kind")
	for kind: StringName in kinds:
		for pulse in 2:
			check(atlas.has_frame("%s/%d" % [kind, pulse]), "Cursor %s/%d" % [kind, pulse])


func test_ui_palette_colors() -> void:
	check_equal(UiPainter.color_named("amber"), Color("#f2b544"), "amber")
	check_equal(UiPainter.color_named("edgeDark"), Color("#080a0e"), "edgeDark")


func test_ui_enums_and_font_defaults() -> void:
	var font := PixelFont.new()
	check(font.line_height > 0 and font.cell_h > 0 and font.space_advance > 0, "Font-Maße lesbar")
	check_equal(PixelFont.NO_SHADOW.a, 0.0, "kein Schatten = transparent")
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
	var planet := PlanetSprite.create("lava", 40, { "seed": 5 })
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
	check_equal(ctx.color_of(0), sim.players[0].color, "Spielerfarbe")
	check_equal(ctx.color_of(Const.NEUTRAL), "yellow", "Neutrale gelb")
	check(ctx.is_friendly(0) and not ctx.is_friendly(Const.NEUTRAL), "eigene Einheiten freundlich, Neutrale nicht")
	check(not ctx.is_friendly(1), "Gegner nicht freundlich")
