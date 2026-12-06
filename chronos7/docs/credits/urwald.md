# Credits: Urwald (urwald.lichtung, urwald.vulkan, urwald.felsen, urwald.hoehle)

All four Urwald rooms are rebuilt from the assets below with one command:
`python3 tools/art/importers/urwald.py` (writes `assets/rooms/urwald/*`, the shared palette
`art_src/palettes/urwald_assets.gpl`, Laigter normal maps and `art_src/urwald/*.pxo`).

**Changes made to every asset listed here:** pixel art is used 1:1 only (cropped, tiled, flipped,
placed); never resampled. Colours were graded (split-toning, haze, tints) and every layer was quantized
to one shared 42-colour Urwald palette (stratified k-means over all four rooms). Normal maps were
generated from the result with Laigter.

| Asset | Author | License | URL | Used for / what was changed |
|---|---|---|---|---|
| Pixel Jungle (tile scene) | knik1985 | **CC-BY 3.0** | https://opengameart.org/content/pixel-jungle-tile-scene | Lichtung: far, middle and close jungle layers (`BG_ground_far/middle/close.png`) as separate parallax layers, top rows of `river.png` as the river, `Tree_2.png` as the dark foreground trunk. Felsen: far jungle and a crop of the close layer (palms and bushes) with a repainted, lobed right edge. Re-graded from daylight to dusk; the crashed plane, shack and other man-made props of the pack are not used. |
| Gothicvania Rocky Pass Environment | Luis Zuno (ansimuz) | Bundled licence: free for personal and commercial use, may be modified and redistributed, credit not required | https://opengameart.org/content/gothicvania-rocky-pass-environment | `back.png` cloud sky for all three outdoor rooms (graded to volcanic dusk / ash red); `middle.png` as distant mountains (Felsen) and lava-lit ridge (Vulkan); `near.png` as the Felsen rock face: arch openings filled, flat areas textured, a cave mouth with rim light and rock teeth painted in; `tileset.png` rock block as texture for the Vulkan ledge, the lava shore and the cave floor; `Props/plant-2.png`. |
| Gothicvania Cemetery Pack | Luis Zuno (ansimuz) | Bundled licence: public domain, free for any use, credit not required | https://opengameart.org/content/gothicvania-cemetery-pack | `tree-3.png` as the dead tree on the volcano slope. The skull carvings in the trunk were repainted with procedural bark; silhouette and branches kept. |
| Sideview Fantasy – Patreon Collection | Luis Zuno (ansimuz) | CC0 (OpenGameArt) | https://opengameart.org/content/sideview-fantasy-patreon-collection | `lava-background/middle-rocks.png` as the lava-lit cliff on the left of the Vulkan room; `treasure-hoard-platform/background.png` tiled as the dripstone wall of the Höhle; `forest-road-background/front.png` (ground rows only) tiled as the river bank / forest floor in Lichtung and Felsen. |
| Super Grotto Escape (Warped) | Luis Zuno (ansimuz) | CC0 (OpenGameArt); bundled licence: free for personal and commercial use, may be modified, credit not required | https://opengameart.org/content/warped-super-grotto-escape-pack | Höhle: `middle.png` stalactite with crystals and the crystal mound (also mirrored as the pillar of the amber vein), crystals recoloured from pink to amber, moss recoloured to brown stone; left crystal cluster of `back.png` as the hanging crystal column. Lichtung / Felsen: `props/palm.png`, `plant-big.png`, `plant.png` as small ferns and plants. |
| Warped Caves Pixel Art Pack | Luis Zuno (ansimuz) | **CC-BY 3.0** (bundled licence; OpenGameArt lists CC0) | https://opengameart.org/content/warped-caves-pixel-art-pack | `props/stalactite.png`, recoloured to brown stone, as stalactites and (flipped) stalagmites in the Höhle. |

## Drawn for this game (no third-party source)

Made in `tools/art/importers/urwald.py` with a small shaded-primitive sprite kit (3–4 tone ramps,
inner lines, 1-px outline) and quantized to the same palette: the Schnappechse (lizard guard), the
Mini-Saurier, the Urfisch, the giant fern (full and with a frond torn off), lianas, the dry branch, the
flint, the amber nugget and its empty hole, the bone pile, amber shards, pterosaur silhouettes, the
volcano silhouettes (far and near) with smoke plumes and lava rivulets, the crusted lava lake, the
lava fall, footprints, and the additive glow layers. The time portal is the shader
`scripts/presentation/fx/portal.gdshader`.

## Attribution line (for the in-game / store credits)

> Jungle art: "Pixel Jungle" by knik1985 (CC-BY 3.0). Rocky Pass, Cemetery, Sideview Fantasy, Super
> Grotto Escape and Warped Caves art by Luis Zuno (@ansimuz), "Warped Caves" under CC-BY 3.0.
> All assets modified (cropped, recoloured, palette-reduced, combined).
