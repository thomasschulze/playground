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
