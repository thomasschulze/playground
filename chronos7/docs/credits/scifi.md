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
