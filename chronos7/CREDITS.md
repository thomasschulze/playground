# CHRONOS-7 – Credits

Spiel, Code, Rätsel, Texte, Musik (LMMS) und alle als „drawn for this game“ markierten Grafiken: CHRONOS-7-Projekt.

**Werkzeuge (Open Source):** Godot Engine 4.5 (MIT), Dialogic 2 (MIT), Pixelorama (MIT), Laigter (GPL-3.0, nur Werkzeug), LMMS (GPL-2.0, nur Werkzeug).

**Pflicht-Namensnennungen (CC-BY 3.0):**
- "Pixel Jungle (tile scene)" von knik1985 – https://opengameart.org/content/pixel-jungle-tile-scene – bearbeitet (Ausschnitt, Farbe, Palette).
- "Warped Caves Pixel Art Pack" von Luis Zuno (@ansimuz) – https://opengameart.org/content/warped-caves-pixel-art-pack – bearbeitet.

Alle übrigen Fremd-Assets sind CC0 / Public Domain (technopeasant, Luis Zuno/ansimuz). Die Namensnennung erfolgt freiwillig. Im Spiel stehen die Credits im Abspann.

Details je Epoche (Asset, Autor, Lizenz, URL, Verwendung, Änderungen) folgen unten. Die Einzeldateien liegen in `docs/credits/`.

# Credits – sci-fi epochs (lab 2026, CHRONOS-7 cockpit, Station Aurelia 2287)

All rooms are rebuilt with one command: `python3 tools/art/importers/scifi.py`.
Every room photo is downscaled by exactly 4 (1920×1080 → 480×270, box filter), graded to night
(gamma, vignette, darker floor, saturation to keep the cyan/violet split) and quantized to one shared
palette: 42 colours from k-means over all six source rooms plus 6 holo accent colours
(`art_src/palettes/scifi_assets.gpl`). Props, signs, screens and holo UI were painted by hand at 480×270
with the pixelkit 5-px font and snapped to the same palette. Lights, particles, shader effects
(light_shaft, fog, heat_haze, portal) and Laigter normal maps are added in the game.

| Asset | Author | License | URL | Used in | What was changed |
|---|---|---|---|---|---|
| Retro-futuristic Spaceship Backdrops – `Laboratory.png` | technopeasant | CC0 | https://opengameart.org/content/retro-futuristic-spaceship-backdrops | `lab` (background), cockpit `view_lab` | Downscaled ×1/4, night grade, quantized. Painted in: whiteboard, night window with skyline and radio mast, wall clock, books and a glowing jar on the wall shelf, monitor in the measuring cabinet, note, coffee mug, open tool cabinet (state). Glow layers: field generator (power on), fuse rack lamps, red warning lamp. For the cockpit window: a 1280×896 crop downscaled ×1/32 into the monitor look (scanlines, rounded corners). |
| Retro-futuristic Spaceship Backdrops – `Shuttle.png` | technopeasant | CC0 | same pack | `cockpit` (background) | Downscaled ×1/4, darker grade, quantized. Painted in: jump lever. Holo overlay: year plate, time dial with labels and lamps, core chamber brackets and glows in the three round scopes, oscilloscope traces, hatch arrow. |
| Retro-futuristic Spaceship Backdrops – `Propulsion.png` | technopeasant | CC0 | same pack | `station.bucht` | Downscaled ×1/4, graded, quantized. Hangar window between the gantry struts replaced by space and a planet; founding plaque („AURELIA 2219“) painted onto the sign post; tool-chest sticker and open lid (state); maintenance drone drawn as a prop (state); beacon and spot-lamp dots. The time portal is the shared `portal` shader in the tunnel mouth. |
| Retro-futuristic Spaceship Backdrops – `Bridge.png` | technopeasant | CC0 | same pack | `station.kontrolle` | Downscaled ×1/4, graded, quantized. Coffee machine front painted on the black cabinet (lit sign, niche, cup, open back panel as state), hazard stripes and REAKTOR stencil on the dark double door, open door with the reactor corridor (state), sticky note, screen contents on the three top monitors and four console screens. |
| Retro-futuristic Spaceship Backdrops – `Engineroom.png` | technopeasant | CC0 | same pack | `station.reaktor` | Downscaled ×1/4, violet grade, quantized. The tall column became a glass tube full of plasma with cyan magnetic rings and a metal collar; holo radiation sign; magenta readouts on the control boxes; plasma cell in its holder (state) with a radiation field. |
| Retro-futuristic Spaceship Backdrops – `Terminal.png` | technopeasant | CC0 | same pack | `station.terminal` | Downscaled ×1/4, graded, quantized. Display window for the four code digits (live readouts), CRT text „REAKTOR CODE?“, green OK key, status lamps. |
| Retro-futuristic Spaceship Backdrops – `Porthole.png` | technopeasant | CC0 | same pack | cockpit `view_station` | 1280×896 crop downscaled ×1/32 into the monitor look. |
| Retro-futuristic Spaceship Backdrops – `Space.png` | technopeasant (pack); the pack's source list names https://opengameart.org/content/space-background-01 | CC0 | same pack | `station.bucht` window | Downscaled ×1/4, darkened; stars behind the hangar window. |
| Pixel Jungle (tile scene) – `composite_512x288.png` | knik1985 | CC-BY 3.0 | https://opengameart.org/content/pixel-jungle-tile-scene | cockpit `view_urwald` | 320×224 crop downscaled ×1/8, brightened, cyan monitor grade, scanlines, quantized to the sci-fi palette. **Attribution required.** |
| Gothicvania Town – `composite.png` | Luis Zuno (ansimuz) | CC0 | https://opengameart.org/content/gothicvania-town | cockpit `view_burg` | 320×224 crop downscaled ×1/8, violet monitor grade, a few lit window pixels, scanlines, quantized. |
| Space Background – `parallax-space-big-planet.png` | Luis Zuno (ansimuz) | CC0 | https://opengameart.org/content/space-background-3 | `station.bucht` window, cockpit `view_station` | Integer downscale (½ and ¼), recoloured blue-green from its own luminance. |

The technopeasant pack is itself made from public-domain photographs (NASA/NARA, Wikimedia Commons), listed
in the pack's `Sources.txt`. Laigter (normal maps) and Pixelorama (`art_src/{lab,cockpit,station}/*.pxo`)
are tools; their output carries no extra license.

---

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

---

# Credits – Burg 1347 (burg.hof, burg.schmiede/Wachstube, burg.turm)

All three rooms are rebuilt with one command: `python3 tools/art/importers/burg.py`
(it also runs `tools/art/stages/normals.py burg` and `tools/art/stages/pxo.py burg`).
Source sprites are used at scale 1 only, with no resampling. To fill 480×270 they are tiled
(`storm_sky`, walls, cobbles, flagstones) or composited from several pieces. All pieces are
night-graded (HSV shifts, gamma, vertical darkening), and the cold teal of the Old Dark Castle
art is shifted to violet while warm colours are kept. Everything is then quantized without
dithering to one shared palette: 32 colours from k-means over all three rooms plus 8 fixed accents
(fire, embers, portal cyan, banner red), 40 in total, stored in `art_src/palettes/burg_assets.gpl`.
Lights, particles (rain, splashes, embers, dust, bubbles), shader effects (rain_sheet, fog,
heat_haze, light_shaft, portal) and Laigter normal maps are added in the game.

| Asset | Author | License | URL | Used in | What was changed |
|---|---|---|---|---|---|
| Gothicvania Town – `background.png` (clouds) | Luis Zuno (ansimuz) | CC0 (pack text: "Public domain … credit is not required") | https://opengameart.org/content/gothicvania-town | `burg.hof` sky, turm window view, Wachstube doorway glimpse | Tiled horizontally, turned into a blue-violet storm sky (hue −115°, darker, gamma), vertical gradient. |
| Gothicvania Town – `middleground.png` (castle silhouette) | Luis Zuno (ansimuz) | CC0 | same pack | `burg.hof` background castle | Crop of the castle, hue −25°, desaturated and darkened. Windows filled in as a separate emissive layer. |
| Gothicvania Town – `houses.png` (house c) | Luis Zuno (ansimuz) | CC0 | same pack | `burg.hof` guard house on the right | Night grade. Window glow and forge glow behind the door as an emissive layer. |
| Gothicvania Town – props (`well`, `wagon`, `barrel`, `crate`, `crate-stack`, `sign`) | Luis Zuno (ansimuz) | CC0 | same pack | `burg.hof` well, hay wagon (the portal hovers above it), barrels, sign; Wachstube crate stack | Night grade, quantized. |
| Gothicvania Town – `hat-man-idle` | Luis Zuno (ansimuz) | CC0 | same pack | `burg.hof` guard (two states: at the gate / stepped aside under the canopy) | Colours remapped to a steel breastplate, halberd drawn by hand. The flipped frame is the "stepped aside" state. |
| Gothicvania Bridge Expansion Pack 1 – `castle.png` | Luis Zuno (ansimuz) | Pack text: free for personal/commercial use, may be modified and redistributed, credit not required (CC0 on OpenGameArt) | https://opengameart.org/content/gothicvania-bridge-expansion-pack-1 | `burg.hof` curtain wall, tower, banner; Wachstube walls, pillars, round window | Wall segments recombined with drawn crenellations into the curtain wall and the round tower. Banner cut out. The round window glazed with storm night (lit by a storm light). Darkened at the top. |
| Gothicvania Patreon's Collection – Old Dark Castle interior background | Luis Zuno (ansimuz) | CC0 (pack text: public domain) | https://opengameart.org/content/gothicvania-patreons-collection | `burg.turm` room (walls, arched window, floor) | 480×270 crop. Teal shifted to violet with warm colours kept. Lower casement opened and the glass made transparent so the storm view, rain and lightning rod show through. |
| Gothicvania Patreon's Collection – Old Dark Castle tileset (door) | Luis Zuno (ansimuz) | CC0 | same pack | `burg.hof` tower door | Door cut out and set into a drawn stone arch, night grade. |
| Gothicvania Patreon's Collection – Gothic Horror `tiles.png` (bricks) | Luis Zuno (ansimuz) | CC0 | same pack | Wachstube forge | Brick tiles used as the forge base and flue. Hood, lintel, coal bed and bellows drawn by hand. |
| Gothicvania Church Pack – `ENVIRONMENT` sprites (candle clusters, candle stand, balustrade) | Luis Zuno (ansimuz) | CC0 (pack text: public domain) | https://opengameart.org/content/gothicvania-church-pack | `burg.turm` candles, stair railing | Panel fill keyed out, recoloured, quantized. Flames on their own emissive layer and halos on an additive layer. |
| Hand-drawn props (this project) | CHRONOS-7 team, drawn in `tools/art/importers/burg.py` | Same as the project | – | all Burg rooms | Cobbles, puddles, canopy, torch, halberd, flagstones, ceiling beams, doorway, forge shape and flames, bellows, anvil on a stump, tongs, hammer board, notice, weapon rack, water barrel, wire coil, wall lantern, shelf, table, alembic, flask, lectern with book, herb beam, star chart, spiral stair, lightning rod with wire and window sill eyelet. All are quantized to the same 40-colour palette. |

Laigter (normal maps) and Pixelorama (`art_src/burg/*.pxo`) are tools; their output carries no extra license.
The packs' HTML/JS demos were not opened or used; only images and license texts were read.
