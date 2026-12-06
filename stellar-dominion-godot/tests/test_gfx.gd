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
