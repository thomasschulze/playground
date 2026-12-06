# Art-Pipeline von CHRONOS-7

Kurzfassung: **Jeder Raum ist ein Ordner mit Dateien.** Godot baut den Raum zur Laufzeit aus
`assets/rooms/<gebiet>/<raum>/room.json` und den PNG-Ebenen daneben. Woher die Bilder kommen,
ist dem Spiel egal: Python-Malcode, Blender-Renderings oder von Hand in Pixelorama gepixelt.
Eine neue Quelle legt einfach dieselben Dateien ab, ohne eine Zeile Code zu ändern.

```
Quelle (beliebig)                     optionale Stufen                 Spiel
─────────────────                     ────────────────                 ─────
tools/art/rooms/*.py  ─┐                                               RoomCatalog.instantiate("lab")
Blender-Renderings    ─┼─► assets/rooms/<gebiet>/<raum>/ ─► normals.py ─► RoomBuilder.build(dir)
Pixelorama / Hand     ─┘     room.json + *.png              pxo.py         → RoomView (Ebenen, Licht,
                                                                              Partikel, Hotspots)
```

## Art-Direction (Stand jetzt)

- Die Zeitmaschine ist **neu, glatt, modernes Sci-Fi**: weiß-graue Verbundwerkstoffe, dunkles Glas,
  Cyan- und Bernstein-Holoanzeigen. Kein Messing, kein Kupfer, kein Steampunk.
- Referenzen: *Primordia*, *Whispers of a Machine*, *Technobabylon*. Gemeint sind detaillierte,
  handgepixelte Hintergründe, stimmungsvolles farbiges Licht, Neon-Akzente und raue Materialien.
  Es werden keine Assets aus diesen Spielen übernommen.
- **Alle Raumgrafiken sind derzeit Platzhalter.** Labor und Cockpit sind prozedural gemalt
  (`tools/art/rooms/lab.py`, `cockpit.py`). Urwald, Burg und Station sind aus der alten
  Browser-Version gerendert (`tools/art/placeholders/`). Die endgültige Grafik soll aus einer
  anderen Quelle kommen, etwa aus Blender-Szenen, die verpixelt und palettenquantisiert werden.
- Die Oberfläche folgt bereits dem Zielstil: dunkle Glasflächen, Cyan-Rahmen, bernsteinfarbene
  Hervorhebungen (`assets/ui/pixel_theme.tres`, `content/dialogic/*.tres`, `PixelUI`).

## Das Raum-Format (`room.json`, Format 1)

Auflösung: 480×270 Pixel. Alle Koordinaten sind Pixel in diesem Raster, mit dem Ursprung oben links.
Bildpfade sind relativ zum Raumordner.

```jsonc
{
  "format": 1,                       // Pflicht. Neuere Formate erzeugen eine Warnung.
  "scene_id": "lab",                 // Pflicht. ID aus der Spiellogik (content/logic/*.gd).
  "size": [480, 270],
  "source": "blender",               // frei: "procedural", "js-placeholder", "blender", "hand" …
  "ambient": "#7c84b4",              // Grundhelligkeit (CanvasModulate). Lichter addieren sich darauf.
  "script": "res://scripts/presentation/rooms/cockpit_room.gd",   // optional: RoomView-Unterklasse

  "layers": [                        // Bildebenen, z bestimmt die Reihenfolge
    { "name": "bg", "image": "bg.png", "pos": [0, 0], "z": -10,
      "normal": "bg_n.png",          // optional: Normal-Map (Tangentenraum, Y nach oben) → reagiert auf Lichter
      "height_map": "bg_height.png" },   // optional: Höhenkarte, Eingabe der Normal-Stufe
    { "name": "glow", "image": "glow.png", "z": 8,
      "blend": "add",                // additiv (Leuchten, Lichtkegel)
      "unshaded": true },            // ignoriert Lichter (Bildschirme, Lämpchen)
    { "name": "machine_on", "image": "machine_on.png", "z": 1,
      "when": { "flag": "lab.power" } }                    // nur sichtbar, wenn das Flag gesetzt ist
    // "when": { "flag": "lab.power", "invert": true }     → nur sichtbar, solange es NICHT gesetzt ist
  ],

  "lights": [                        // PointLight2D mit weichem Radialverlauf
    { "name": "lampe", "pos": [226, 128], "color": "#ffb85a", "energy": 1.2,
      "scale": 1.5,                  // Radius-Faktor (1.0 ≈ 128 px)
      "height": 40,                  // Höhe über der Ebene (wirkt auf Normal-Maps)
      "flicker": "steady",           // steady | fire | fire_soft | neon | pulse | storm | blink (unbekannt → Warnung, steady)
      "shadow": false,
      "when": { "flag": "lab.power" } }
  ],

  "particles": [                     // CPUParticles2D aus Presets
    { "name": "staub", "preset": "dust", "rect": [0, 0, 480, 270], "color": "#ffffff",
      "amount": 24, "z": 5 }         // presets: dust, embers, sparks, rain, steam, bubbles, snow (unbekannt → Warnung, dust)
  ],

  "effects": [                       // Shader-Flächen aus scripts/presentation/fx/<shader>.gdshader
    { "name": "hitze", "shader": "heat_haze", "rect": [0, 180, 480, 90], "z": 4,
      "params": { "strength": 0.004 } }   // Shader-Uniforms; "#rrggbb" → Color, [x, y] → Vector2
    // statt "rect" geht auch "polygon": [[x, y], …]   (UV wird auf die Bounding-Box gelegt)
    // Shader: light_shaft, heat_haze, fog, rain_sheet, tunnel, portal
    // portal: Zeitportal (die Maschine in den Epochen), additives wirbelndes Hochoval, Cyan-Kern, weißer Rand;
    //         Uniforms tint (Color, #5ae6ff), intensity (1.0), speed (1.0) → {"shader":"portal","rect":[x,y,w,h],"z":3}
  ],

  "markers": { "year_display": [105, 133] },  // benannte Punkte für Raum-Skripte (Marker2D)

  "readouts": [                      // Live-Text, an einen Spielwert gebunden (StateView.value) – kein Skript nötig
    { "name": "digit_1", "value": "station.code", "index": 0,   // index: Element eines Array-Werts
      "at_hotspot": "ziffer1",       // mittig auf diesen Hotspot (oder "pos": [x, y] = linke obere Ecke)
      "size": [18, 18], "color": "#4ae0dc", "background": "#061418", "z": 9 }
  ],                                 // Startwerte kommen aus dem Inhalt (GameContent.initial_values)

  "params": {                        // freie Daten für das Raum-Skript (RoomView.params)
    "window_light": { "lab": "#8090d0", "urwald": "#ffa060" }   // Cockpit: Fensterlicht je Fensterbild
  },

  "hotspots": [                      // Klickflächen; IDs müssen zur Logik passen (Test prüft das)
    { "id": "maschine", "polygon": [[300, 60], [420, 60], [430, 220], [290, 220]],
      "art": ["machine", "machine_on"] }    // optional: Ebenen, die zu diesem Hotspot gehören
  ]
}
```

Daraus baut `RoomBuilder` (`scripts/presentation/rooms/room_builder.gd`) diesen Knotenbaum.
Alle Namen werden in snake_case umgewandelt; Hotspot-IDs bleiben, wie die Logik sie vorgibt:
`ambient`, `art/<ebene>`, `fx/<effekt>`, `lights/<licht>`, `particles/<name>`, `markers/<name>`,
`readouts/<name>` und `hotspots/<id>` (HotspotArea + CollisionPolygon2D). Raum-Skripte wie das
Cockpit greifen über diese Namen zu. Das Cockpit erwartet die Ebenen `view_<fensterbild>`,
`lamp_<ziel>`, `slot_1..3` und `core_glow`, den Marker `year_display`, die Lichter `window` und
`core` sowie `params.window_light`. Welches Fensterbild ein Ort zeigt, legt der Inhalt fest:
`Destination.window_view_id` (z. B. Heimkehr → `lab`), sonst die id des Ziels.

### Regeln für neue Quellen (z. B. Blender)

1. Eine PNG pro Ebene, 8-bit RGBA. Transparente Pixel haben Alpha 0, Pixelkanten sind hart
   (kein Antialiasing in die Transparenz).
2. Ebenen dürfen kleiner als 480×270 sein: dann `pos` setzen.
3. Zustände (Strom an/aus, Tür offen, Gegenstand genommen) werden als eigene Ebenen mit `when`
   abgelegt, nicht als eigene Räume. Die Flags stehen in `content/logic/*.gd`.
4. Hotspot-IDs aus der Logik übernehmen. `godot --headless --path . -s tests/run_tests.gd`
   meldet fehlende oder überzählige Flächen, fehlende Dateien und unbekannte Lichtmodi.
5. Normal-Maps sind optional. Fehlen sie, kann die Laigter-Stufe sie erzeugen (siehe unten).
6. Lichter in `room.json` beschreiben die Lichtstimmung im Spiel. In Blender gebackenes Licht und
   Spiel-Lichter sollten zusammenpassen: Bake eher neutral, Farbakzente als Spiel-Lichter.

## Optionale Stufen (für jede Quelle)

| Stufe | Aufruf | Wirkung |
|---|---|---|
| Normal-Maps (Laigter) | `python3 tools/art/stages/normals.py [gebiet│scene_id│pfad …] [--force]` | Für jede beleuchtete Ebene ohne `normal` (nicht `unshaded`/additiv): nimmt `height` oder sonst das Diffusbild, ruft `tools/art/normals.sh` auf (Laigter headless, `QT_QPA_PLATFORM=offscreen`), schreibt `<ebene>_n.png` und trägt `normal` ins Manifest ein. |
| Pixelorama-Projekt | `python3 tools/art/stages/pxo.py [gebiet│scene_id│pfad …]` | Legt alle Ebenen eines Raums als Ebenen in `art_src/<gebiet>/<raum>.pxo` ab, zum Nachpixeln in Pixelorama. Danach die Ebenen wieder als PNG in den Raumordner exportieren. |

Ohne Argumente laufen beide Stufen über alle Räume. Laigter liegt unter `/opt/tools/laigter/laigter`
(anderer Pfad: `LAIGTER=/pfad/zu/laigter`).

## Die prozedurale Platzhalter-Quelle

```
python3 tools/art/build.py                      # alles: Paletten, Items, UI, alle Räume (+ Stufen)
python3 tools/art/build.py lab cockpit          # nur einzelne Gebiete
python3 tools/art/build.py lab --preview /tmp/v # zusätzlich flache Vorschau-PNGs
python3 tools/art/build.py --no-normals --no-pxo
```

- `tools/art/pixelkit/` ist ein kleines Malwerkzeug (numpy): Masken, Formen, Texturen,
  Paletten mit geordnetem Dithering, ein 5-px-Font und ein Pixelorama-`.pxo`-Writer.
  `room.py` schreibt das Manifest.
- `tools/art/palettes.py` enthält die Gebietspaletten. Sie werden auch als `.gpl` und als Farbfeld
  nach `art_src/palettes/` exportiert und lassen sich so in Pixelorama laden.
- `tools/art/items.py` erzeugt die 21 Inventar-Icons (24×24) nach `assets/items/`.
- `tools/art/ui.py` erzeugt Eck-Icons, Cursor, Logo und App-Icon nach `assets/ui/`.
- `tools/art/placeholders/` rendert die Szenen der alten Browser-Version (Node,
  `export_js_scenes.mjs`) und legt das Ergebnis als `art_src/placeholders/*.png` ab. Die Messing-Rampe
  der alten Maschine wird dabei gegen die weiß-graue ersetzt. Die alte Version wird nur gelesen.
  Ist `art_src/placeholders/index.json` vorhanden, werden die gecachten PNGs verwendet.

**Bitte keinen weiteren Aufwand in die prozeduralen Raumbilder stecken.** Sie dienen nur als
Platzhalter, bis die neue Grafikquelle liefert.

## Schriften, Dialoge, Musik

- Pixel-Fonts: `tools/fonts/bdf_to_bmfont.py` → `assets/fonts/*.fnt`. Die Größe 13 muss zur
  Theme-Größe passen.
- Dialogic: Timelines in `content/dialogic/timelines/*.dtl`. Figuren erzeugt und registriert
  `godot --headless --path . -s tools/dialogic/build_dialogic.gd`.
- Musik (LMMS 1.2): `tools/music/compose.py` schreibt `chronos_theme.mmp` (A-Moll, 84 BPM,
  24 Takte ≈ 69 s, loopt) und `travel_whoosh.mmp`. `tools/music/render.sh` rendert headless nach
  `assets/audio/music/chronos_theme.ogg` und `assets/audio/sfx/travel.ogg` und erzeugt mit
  `sfx.py` die übrigen Effekte (pickup, click, step, thunder). Wer die `.mmp` in LMMS von Hand
  weiterbearbeitet, rendert mit `render.sh --no-compose`.
