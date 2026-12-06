# CHRONOS-7: free background candidates (480x270 target)

Date: 2026-12-06. All files come from **opengameart.org** (OGA). itch.io asset pages and downloads were blocked (see "Refused hostnames"), so nothing in this folder comes from itch.
Base path: `/home/user/chronos7-assets/candidates/`. Each candidate folder holds the original files copied out of the pack. `composite.png` files are my own flattening of parallax layers. Full original packs, with extracted archives and bundled license files, are in `_packs/<slug>/` and `_singles/<slug>/`. Contact sheets: `sheet-<NN-name>.png`.
Source URL pattern: `https://opengameart.org/content/<slug>`.

## The honest summary first
Nothing free and properly licensed matches the Primordia / Whispers of a Machine look: painted, first-person, room-sized scenes. What exists falls into two groups:
1. **Luis Zuno ("ansimuz") pixel art** (Gothicvania, Warped, Sideview Fantasy/Sci-Fi, Space/Mountain/Industrial parallax). It is rich, moody pixel art with colored light, all from one artist, and mostly CC0. But it is **side-on platformer parallax art** at about 240-384 x 160-240 px. It reads as "looking into a room/landscape" once the platform tiles are left out. It needs widening (the layers tile horizontally) and some height (sky or ceiling) to fill 480x270.
2. **technopeasant "Retro-futuristic Spaceship Backdrops"** (CC0, 20 images, 1920x1080). These are true **first-person** sci-fi rooms (bridge, corridor, lab, engine room, shuttle cockpit, porthole). They are posterized public-domain photos in a cyan/violet palette, so they look "digitized" rather than painted. Scaled 4x down to 480x270 with palette reduction, they come closest to the Whispers of a Machine feel for scenes 1, 2, 9, 10 and 11. They do not match the ansimuz style.

Fit rating: 5 = drop-in, 1 = barely usable.

---

## 1. Modern sci-fi lab / workshop at night
| | Path | Author | License | Native | Style | Fit |
|---|---|---|---|---|---|---|
| A | `01-lab/A-ansimuz-warped-scifi-lab/` (back/middle/front + composite.png) | Luis Zuno (ansimuz) | CC0 on OGA; bundled txt: free personal/commercial use, modify, redistribute | 320x240, 3 layers | Dark teal lab with glowing cloning tubes, detailed pixel art, night mood. Side-on wall but reads as a room. Needs props for the time machine. | 3 |
| B | `01-lab/B-technopeasant-retro-laboratory/` (Laboratory.png, Main-Computer.png) | technopeasant | CC0 | 1920x1080 (exactly 4x 480x270) | First-person lab, posterized photo in cyan/violet. "Digitized" look, not painted. | 3 |
| C | `01-lab/C-ansimuz-scifi-interior-platform/` | ansimuz | CC0 | 501x192 preview | Sci-fi interior wall strip, platformer layout | 2 |
Sources: warped-sci-fi-lab, retro-futuristic-spaceship-backdrops, sideview-sci-fi-patreon-collection

## 2. Time-machine cockpit / control room
| | Path | Author | License | Native | Style | Fit |
|---|---|---|---|---|---|---|
| A | `02-cockpit/A-voypix-lofi-spaceship-window/` | VoyPix | CC-BY 4.0 | 360x120 (3:1) | Detailed pixel-art cockpit dash with a galaxy view, strong red/blue light. A pilot figure sits in the seat and would need painting out. Needs vertical extension for 16:9. | 3 |
| B | `02-cockpit/B-technopeasant-retro-shuttle/Shuttle.png` | technopeasant | CC0 | 1920x1080 | First-person wall of retro control panels | 3 |
| C | `02-cockpit/C-technopeasant-retro-porthole/Porthole.png` | technopeasant | CC0 | 1920x1080 | Cupola window onto stars (ISS-like) | 2 |
Sources: lo-fi-girl-goes-on-a-space-journey, retro-futuristic-spaceship-backdrops

## 3. Prehistoric jungle with volcano
| | Path | Author | License | Native | Style | Fit |
|---|---|---|---|---|---|---|
| A | `03-jungle-volcano/A-knik1985-pixel-jungle/` (layers, composite.png, composite_512x288.png, trees, crashed plane) | knik1985 | CC-BY 3.0 | 512x512 layers; scene content about 512x330; 16:9 crop 512x288 supplied | Painterly pixel jungle with palms and a river, daylight. Remove the plane and shack props. No volcano. | 3 |
| B | `03-jungle-volcano/B-emcee-flesher-giant-jungle/` | Emcee Flesher (derived from ansimuz + Glitch) | CC-BY 4.0 (credit the upstream authors too) | 320x256 (mocks are 2x) | Lush alien-purple giant jungle with mushrooms, close to the ansimuz palette | 3 |
| C | `03-jungle-volcano/C-cubbic-volcano-backdrop/` | cubbic | CC-BY 3.0 / CC-BY-SA 3.0 | 1280x320 (chunky pixels) | Erupting volcano range in coarse pixels. Usable as a far layer behind A or B. | 2 |
Sources: pixel-jungle-tile-scene, space-merc-redux-giant-jungle-environment, volcano-background

## 4. Lava field / river bank
| | Path | Author | License | Native | Style | Fit |
|---|---|---|---|---|---|---|
| A | `04-lava-river/A-ansimuz-lava-background/` (preview + background, middle-rocks, lava-tile) | ansimuz | CC0 | 432x240 | Volcanic cavern with a lava fall and a lava lake, rich red/purple light. Best single fit for this scene. | 4 |
| B | `04-lava-river/B-ansimuz-grotto-escape-2-lava/` | ansimuz | CC-BY 3.0 | 448x160 bg; 1504x256 preview | Blue tech-ruin cave with a lava pool. More tileset than scene. | 2 |
| C | `04-lava-river/C-knik1985-jungle-river/composite.png` | knik1985 | CC-BY 3.0 | 512x288 | Jungle river bank in daylight; could be recolored | 2 |
Sources: sideview-fantasy-patreon-collection, grotto-escape-ii-environment, pixel-jungle-tile-scene

## 5. Cave interior (amber, crystals)
| | Path | Author | License | Native | Style | Fit |
|---|---|---|---|---|---|---|
| A | `05-cave/A-ansimuz-super-grotto-crystals/` (back/far/middle + composite + preview) | ansimuz | CC0 | 304-368x240 layers | Dark cave with big pink/teal crystal clusters | 4 |
| B | `05-cave/B-ansimuz-treasure-hoard-amber/` | ansimuz | CC0 | 432x240 | Glowing amber/gold cave hoard on a red background. Works for an "amber" cave. | 3 |
| C | `05-cave/C-ansimuz-warped-caves/` | ansimuz | OGA says CC0, bundled txt says CC-BY 3.0, so credit him | 240-272x176 | Neon-purple fungus/crystal cave, brighter and more stylized | 3 |
Sources: warped-super-grotto-escape-pack, sideview-fantasy-patreon-collection, warped-caves-pixel-art-pack

## 6. Medieval castle courtyard, night, rain
| | Path | Author | License | Native | Style | Fit |
|---|---|---|---|---|---|---|
| A | `06-castle-courtyard-night/A-ansimuz-gothicvania-night-town/` (preview + 7 layers) | ansimuz | CC0 | 512x224 | Moody night town under mountains, lit windows. Add rain in Godot (GPUParticles2D). A town rather than a courtyard. | 3 |
| B | `06-castle-courtyard-night/B-ansimuz-gothicvania-town/` | ansimuz | CC0 | 384x288 layers; 1536x288 preview | Dusk gothic street with a castle silhouette, purple light. Height 288 suits 270 well. | 3 |
| C | `06-castle-courtyard-night/C-indiesquid-dark-night-castle/` | IndieSquid | CC-BY 3.0 | 1500x990 | Painted (not pixel) misty castle on a cliff under a full moon. Good establishing shot. | 2 |
Sources: gothicvania-patreons-collection, gothicvania-town, dark-night-full-moon-background

## 7. Medieval forge / smithy interior: no acceptable candidate
| | Path | Author | License | Native | Style | Fit |
|---|---|---|---|---|---|---|
| A | `07-forge/A-ansimuz-gothic-castle-hall/` | ansimuz | CC0 | 480x336 sheet of wall panels | Dark stone hall pieces. A smithy would have to be assembled and painted. | 1 |
| B | `07-forge/B-nila122-tavern-interior/` | nila122 | CC-BY-SA 3.0 | 800x600 | Clean digital-painted tavern. Wrong style (not pixel), wrong room. | 1 |
Sources: gothicvania-patreons-collection, tavern-background

## 8. Alchemist / wizard tower, tower top in storm: weak
| | Path | Author | License | Native | Style | Fit |
|---|---|---|---|---|---|---|
| A | `08-wizard-tower/A-ansimuz-gothicvania-church-interior/` (backgrounds.png panels, title-screen.png) | ansimuz | CC0 | 624x192 panel sheet; 384x224 title bg | Gothic windows, pillars and altar in violet. Could be built into a tower chamber. | 2 |
| B | `08-wizard-tower/B-ansimuz-gothic-castle-hall/` | ansimuz | CC0 | 480x336 panels | Same as 7A | 1 |
Sources: gothicvania-church-pack, gothicvania-patreons-collection

## 9. Space station bridge
| | Path | Author | License | Native | Style | Fit |
|---|---|---|---|---|---|---|
| A | `09-station-bridge/A-technopeasant-retro-bridge/` (Bridge, Control-Panel, Telemetry) | technopeasant | CC0 | 1920x1080 | First-person retro-futurist control room, posterized photo | 3 |
| B | `09-station-bridge/B-voypix-lofi-spaceship-window/` | VoyPix | CC-BY 4.0 | 360x120 | See 2A | 2 |
Sources: retro-futuristic-spaceship-backdrops, lo-fi-girl-goes-on-a-space-journey

## 10. Station corridor / airlock / hangar
| | Path | Author | License | Native | Style | Fit |
|---|---|---|---|---|---|---|
| A | `10-corridor-hangar/A-ansimuz-bulkhead-walls-hangar/` (x1 + 4 layers) | ansimuz | CC0 | 352x224 | Dim brown hangar with ceiling lights and a robot arm. Reads as a room. | 3 |
| B | `10-corridor-hangar/B-technopeasant-retro-corridor/` (Corridor, Engineering) | technopeasant | CC0 | 1920x1080 | First-person one-point-perspective corridor. Ideal composition for point-and-click. | 3 |
| C | `10-corridor-hangar/C-ansimuz-cyberpunk-corridor/` | ansimuz | CC0 | 1248x176 (tiles at 272) | Teal corridor strip, very low height | 2 |
Sources: bulkhead-walls-hangar, retro-futuristic-spaceship-backdrops, sideview-sci-fi-patreon-collection

## 11. Reactor room
| | Path | Author | License | Native | Style | Fit |
|---|---|---|---|---|---|---|
| A | `11-reactor/A-technopeasant-retro-engineroom/` (Engineroom, Propulsion) | technopeasant | CC0 | 1920x1080 | First-person machinery hall / engine test stand | 3 |
| B | `11-reactor/B-ansimuz-industrial-parallax/composite.png` | ansimuz | CC0 | 272x160 | Green-lit industrial towers. An exterior, but it has the mood. | 2 |
| C | `11-reactor/C-reactorcore-core-machines-kit/` (8 sample sprites; full pack in `_packs/core-reactor-machines`) | Reactorcore | CC0 | modules (24 px/tile) | Pixel reactor/generator modules for building a reactor wall | 2 |
Sources: retro-futuristic-spaceship-backdrops, industrial-parallax-background, core-reactor-machines

## 12. Space with stars and planet
| | Path | Author | License | Native | Style | Fit |
|---|---|---|---|---|---|---|
| A | `12-space/A-ansimuz-space-background/` (5 layers + composite) | ansimuz | CC0 | 272x160 | Dark maroon pixel space with a dithered planet and a ringed planet. Same family as the rest. | 4 |
| B | `12-space/B-rawdanitsu-space-backgrounds-8/` (Scene-2, Scene-3) | Rawdanitsu | CC0 | 2732x1536 | Painted nebula with a planet (not pixel art). Downscales well to 480x270. | 4 |
| C | `12-space/C-emr-magma-spacescapes/` (0, 1, 5 converted to PNG; 30 in pack) | emr | CC-BY-SA 3.0 | 333x271 (has a frame border to crop) | Painted Earth-like planets at sunrise | 3 |
Sources: space-background-3, space-backgrounds-8, magma-spacescapes. Extra: `_packs/seamless-space-backgrounds` (Screaming Brain Studios, CC0, 512x512 tiling nebulae) and `_packs/space-backgrounds-planets` (dog-eared, CC0).

## 13. Title screen
| | Path | Author | License | Native | Style | Fit |
|---|---|---|---|---|---|---|
| A | `13-title/A-ansimuz-mountain-dusk/` (5 layers + composite 544x160) | ansimuz | CC0 | 272x160 tiles | Moody dusk mountains with a moon, classic parallax title look | 4 |
| B | `13-title/B-ansimuz-cyberpunk-street/` | ansimuz | CC-BY 3.0 (OGA page) | 608x192 | Neon night street (fits a "modern era" opening) | 3 |
| C | `13-title/C-rawdanitsu-space-scene/` | Rawdanitsu | CC0 | 2732x1536 | Painted nebula with planets, a time/space feel | 3 |

---

## Recommendation
**Base the game on the Luis Zuno (ansimuz) family.** It covers scenes 1, 4, 5, 6, 10, 12 and 13 at fit 3-4, all CC0 or CC-BY 3.0, in one consistent style: dark palettes, glowing colored light, dense detail. The bonus packs `gothicvania-*`, `warped-city`, `magic-cliffs`, `gotthicvania-swamp`, `gothicvania-rocky-pass` and `junk-wasteland` are also in `_packs/`.
- Technical approach: ansimuz art is 160-240 px tall. Either (a) render the game at 480x270 and display the art at 1x, extending the top and bottom with the sky/ceiling layer and tiling horizontally, or (b) consider a 320x180 internal resolution with the art at 1x (cropping 240 to 180) and upscale 6x to 1080p. Option (b) matches this art much better than 480x270.
- First-person feel: these are side views, so present them as "looking into" a room, as in early Sierra/Lucas sideview rooms. That is acceptable per the brief, but it is not Primordia's framing.
- For a sci-fi act, the **technopeasant Retro-futuristic Spaceship Backdrops** (CC0, 20 first-person rooms, 1920x1080 = 4x 480x270) are the only true first-person set. They clash with ansimuz unless the whole space-station era is given a deliberately different "digitized/posterized" palette. That could be justified in the story as a different time period.
- Credits to keep for CC-BY: VoyPix, knik1985, Emcee Flesher (+ ansimuz, Glitch), cubbic, IndieSquid, Luis Zuno for the Warped Caves / Grotto Escape 2 / Cyberpunk Street / Magic Cliffs packs. CC-BY-SA items (emr Magma Spacescapes, nila122 tavern, cubbic alt) require share-alike for derived art; avoid them if that matters.

## Gaps: retheme these puzzles
- **7 Forge/smithy:** nothing usable. Retheme to a **cave forge using the lava cavern** (4A) or the amber hoard cave (5B), e.g. a "dwarven/primitive smelting cave".
- **8 Wizard tower / storm:** only gothic panel sheets (fit 2). Retheme to a **gothic chapel/crypt** built from the Gothicvania Church/Cemetery packs, or move the storm outdoors to the Gothicvania night-town / rocky-pass exterior.
- **6 Castle courtyard:** acceptable only as a **night town street** (Gothicvania). Rain has to be added as an effect.
- **3 Jungle volcano:** jungle exists, but no jungle-with-volcano painting. Layer the cubbic volcano behind a jungle, or make it **"jungle river" + separate "lava cavern"**.
- **9/11 Bridge and reactor** exist only in the posterized-photo style (technopeasant). In ansimuz style, the nearest are the hangar (10A), the lab (1A) and the industrial skyline (11B). Consider merging bridge, reactor and lab into fewer sci-fi rooms.
- **2 Cockpit:** VoyPix is good but 3:1 and has a pilot drawn in. Could be framed as a letterboxed view with UI panels above/below.

## Refused hostnames / network notes
- `pixels-hunter.itch.io`: curl refused by the egress proxy (HTTP 403 connect_rejected). All itch.io **author subdomains** (`<author>.itch.io`) are therefore unreachable. Every itch asset page, license text and download lives on those subdomains, so **no itch assets could be checked or downloaded**. The file CDN behind them was never reached, so its hostname is unknown.
- `lynocs.itch.io`: WebFetch also failed (DNS not resolved: outside the allowed domains).
- `itch.io` browse pages work, but four quick requests in a row hit a Cloudflare "Just a moment" challenge. I did not retry around it.
- `opengameart.org`: fully reachable. Everything here comes from OGA.

### itch.io leads (seen in listings, NOT verified or downloaded; check the license on the page if `*.itch.io` gets allowed)
ansimuz "Legacy Collection" (gothicvania-patreon-collection), ansimuz "Warped Sci-Fi Lab", "Caverns Environment", "Space Backgrounds"; edermunizz "Free Pixel Art Forest"; vnitti parallax backgrounds; Screaming Brain Studios space/sky (CC0, many also on OGA); free-game-assets (craftpix) backgrounds; dead-pixelsz "Background Series - Laboratory" (license unclear); lynocs "Background Pack"; assetsmithy "5 free sci-fi 2D backgrounds" (check whether AI-generated). An allowlist of `ansimuz.itch.io`, `vnitti.itch.io` and `edermunizz.itch.io` would be the most valuable.

## Safety notes
Archives were extracted with `python3 -I -m zipfile -e` into fresh `x/` folders. Nothing was executed. Some packs contain Phaser demo `index.html`/`.js` files (gothicvania-cemetery, gothicvania-town, warped-caves, warped-city): untouched, do not open them. The `.psd` files in `various-rooms-made-for-an-adventure-game` were only read by PIL for preview PNGs. That set (amateur cartoon AGS rooms, CC-BY-SA) was rejected on style.
