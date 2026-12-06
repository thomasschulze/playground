# STELLAR DOMINION → Godot 4: Portierungsplan (Auftrag für einen Agenten)

## 0. Auftrag in einem Satz

Portiere das Browser-RTS `stellar-dominion/` (JavaScript, Canvas, Web Audio, etwa 17.000 Zeilen) als
**neues Godot-4.5-Projekt in `stellar-dominion-godot/`** (Repo `thomasschulze/playground`). Spielregeln,
Kampagne, Look (640×360-Pixel-Art) und deutsche Oberfläche bleiben **1:1** erhalten. Das JS-Projekt bleibt
unverändert. Es dient als Referenz, Bake-Quelle für Grafik und Ton und als Orakel für Golden-Trace-Tests.

**Nicht anfassen:** `rostfall/`, `chronos7/` (nur lesen: Vorlage für Godot-Konventionen, Test-Runner, Web-Export).

## 1. Pflichtlektüre vor dem Start

1. `stellar-dominion/CLAUDE.md`: Spiel, Steuerung, Befehle, offene Punkte
2. `stellar-dominion/src/data/CONTRACT.md`: **verbindlicher Schichtvertrag**, Read-Model, Sim-API, Events, gfx/audio-API
3. `stellar-dominion/src/data/protocol.js`, `readModel.js`, `constants.js`
4. `chronos7/CLAUDE.md`, `chronos7/project.godot`, `chronos7/tests/run_tests.gd` + `test_case.gd`, `chronos7/tools/export_web.sh`
   (Godot-Konventionen dieses Repos: GDScript, `gl_compatibility`, eigener Test-Runner, Web-Export unter 32 MiB pro Datei)

## 2. Grundentscheidungen (festgelegt, nicht neu diskutieren)

| Thema | Entscheidung | Begründung |
|---|---|---|
| Engine | Godot **4.5.1**, **GDScript** mit durchgehend statischen Typen, Renderer `gl_compatibility` | wie chronos7; Web-Export ohne .NET |
| Auflösung | Viewport 640×360, `stretch/mode="viewport"`, ganzzahlige Skalierung, Texturfilter Nearest, Pixel-Snap an | Look 1:1 (`SCREEN_W/H`, Sidebar 144 px, Spielfeld 496×360) |
| Simulation | **zeilennaher Port** von `src/sim` nach `scripts/sim/` als `RefCounted`-Klassen ohne Szenenbaum, ohne `randf()` und ohne Zeitfunktionen | Determinismus, headless testbar, gleiche Balance |
| Grafik | **Statische Sprites offline aus dem JS-Code backen** (Node + Playwright/Chromium → PNG-Atlanten + JSON). Laufzeit-Rendering (Welt, Nebel, Minimap, Effekte, Wasser) in Godot neu | Die prozeduralen Generatoren (~4.700 Zeilen, Voxel, Pixel für Pixel) wären in GDScript langsam und fehleranfällig. Gebacken bleibt der Look bitgleich |
| Terrain | **pro Mission gebacken** (8 Karten): Die Karte hängt nur von `def.seed/size/biome/zones` ab, nicht vom Schwierigkeitsgrad (`MissionSetup.js`) | Ein Test sichert, dass die Godot-Karte bitgleich zur JS-Karte ist (Hash) |
| Ton | SFX, Chirp-Stimme und Musik **offline per `OfflineAudioContext` in headless Chromium rendern** → WAV/OGG. Adaptive Musik über Stems mit Crossfade. Ansager über `DisplayServer.tts_speak` (deutsche Stimme), sonst gebackener Chirp, Untertitel immer | Web Audio gibt es in Godot nicht; die Rezepte bleiben die Quelle |
| UI | Godot-Szenen pro Spielszene, Zeichnen über eigene `Control`s mit `_draw()`, gebackener Pixel-Font (`FontFile`) und UI-Kit-Texturen (`NinePatchRect`) | pixelgenauer C&C-Look statt Godot-Theme-Optik |
| Persistenz | `ConfigFile` unter `user://` (Settings, Kampagnenfortschritt); Missionscodes portiert | ersetzt localStorage/SafeStorage |
| Verhalten | **Keine Änderungen an Regeln oder Balance während des Ports.** Offene Review-Punkte aus `CLAUDE.md` erst nach Phase 8 | Golden Traces müssen passen |
| Arbeitsweise | Größere Code-Schritte mit `arxitect:architect` (Implementieren → OO-, Clean-Architecture- und API-Review → iterieren), wie im Repo üblich | Projektkonvention |

## 3. Zielstruktur

```
stellar-dominion-godot/
  project.godot  export_presets.cfg  CLAUDE.md  README.md
  scripts/
    data/        # Port von src/data: constants, protocol, units, buildings, weapons, terrain, biomes, factions, missions, options
    sim/         # Port von src/sim (gleiche Unterordner: core, map, path, entities, systems, ai, commands, setup) + simulation_api.gd
    gfx/         # Laufzeit: sprite_atlas.gd (lädt Bake-JSON), world_view.gd, fog_view.gd, minimap.gd, effects/, unit_visuals.gd
    audio/       # audio_service.gd (Busse, Lautstärken), sfx_player.gd, music_player.gd (Stems), voice.gd (TTS + Chirp), director.gd
    ui/          # scenes/, game/ (Hud, Sidebar, BuildColumn, Selection, OrderResolver, GameController, Camera, modes, MessageLog, PauseMenu, PieMask), widgets/, input/
    app/         # app.gd (Autoload, Composition Root), game_loop (fester 60-Hz-Akkumulator), settings.gd, campaign_progress.gd, mission_codes.gd, shot_director.gd
  scenes/        # .tscn je Szene: title, galaxy, mission_select, briefing, landing, game, debrief, ending, options, help, credits
  assets/
    sprites/     # gebackene Atlanten *.png + *.json (Anker ox/oy, Frames, Facings)
    terrain/     # m1..m8: base.png, liquid_mask.png, minimap.png + meta.json
    fonts/       # pixel_font.png + .fnt / FontFile
    audio/sfx/ audio/music/ audio/voice/
  tests/         # run_tests.gd + test_case.gd (nach chronos7), test_*.gd, golden/*.json
  tools/
    bake/        # Node-Skripte, die stellar-dominion/src/gfx + src/audio importieren und Assets erzeugen
    golden/      # Node-Skript, das mit der JS-Sim Golden Traces erzeugt
    export_web.sh
```

Die Schichtregeln aus `CONTRACT.md` gelten weiter, auf GDScript übertragen:

```
app ──► ui ──► gfx ──► data
 │       └──► sim ──► data        ui/app erreichen sim NUR über SimulationApi
 └──► audio ──► data              gfx/audio lesen nur das Read-Model, kennen keine sim-Klassen
```

`scripts/sim/**` und `scripts/data/**` dürfen weder `Node`, `Engine`, `Time`, `randf/randi` noch `preload` aus
`gfx/ui/audio/app` verwenden. Das prüft `tests/test_architecture.gd` automatisch und erledigt damit auch CA-018.

## 4. Port-Regeln für die Simulation (Determinismus-Fallen JS → GDScript)

- **RNG mulberry32** (`sim/core/rng.js`): GDScript-`int` hat 64 Bit. Nach jeder Operation `& 0xFFFFFFFF`
  maskieren. `Math.imul(a,b)` → `(a * b) & 0xFFFFFFFF` (der Überlauf wraps, die unteren 32 Bit stimmen).
  `>>>` → `>>` auf dem maskierten, positiven Wert. Ergebnis `/ 4294967296.0`. Unit-Test gegen die
  ersten 1.000 JS-Werte für mehrere Seeds.
- Bitoperationen `|`, `^`, `~`, `x | 0` liefern in JS **signed 32 Bit**: explizit nachbilden (Helper `i32()`/`u32()` in `sim/core/bits.gd`).
- `Math.floor` → `floori()`/`floorf()`. **Nie** `int()` für negative Werte (das schneidet ab statt abzurunden).
  `Math.round` (rundet .5 nach +∞) ≠ `round()` in Godot (rundet von 0 weg): eigenen Helper `js_round()` verwenden.
- **Sortierung:** `Array.sort` in JS ist stabil, Godots `sort_custom` **nicht**. Jede Sortierung bekommt einen
  Tiebreak (z. B. `id`), oder ein eigener stabiler Merge-Sort im Helper.
- `Map`/`Set`: `Dictionary` (behält wie JS die Einfügereihenfolge). Ein Set wird zu einem `Dictionary` mit `true`-Werten.
- Typed Arrays: `Uint8Array` → `PackedByteArray`, `Uint16Array`/`Int*` → `PackedInt32Array`, `Uint32Array` → `PackedInt64Array`.
  `Float64Array` → `PackedFloat64Array`.
- Ganzzahldivision: `a / b` mit zwei `int`s ist in GDScript eine Ganzzahldivision, in JS nicht. Werte wo nötig als `float` führen.
- Objekte mit dynamischen Feldern (Entities): eigene Klassen `Unit`, `Building`, `Projectile` mit typisierten Feldern,
  **Feldnamen in snake_case**, aber eine Abbildung 1:1 auf das Read-Model in `CONTRACT.md` (Doku-Tabelle in `CONTRACT_GODOT.md`).
- Strings aus `protocol.js` werden zu `const`-StringNames in `scripts/data/protocol.gd` (Werte identisch zu JS, damit sich Traces vergleichen lassen).
- `Infinity`/`NaN` → `INF`/`NAN`, `null` → `null` bzw. `-1`/`0` (wie in JS dokumentiert, z. B. `targetId 0`).
- Performance: Die JS-Sim braucht < 0,1 ms pro Tick, GDScript ist etwa 20–50× langsamer. Ziel sind ≤ 3 ms pro Tick auf der größten
  Karte (72², M8). Dafür: statische Typen, Packed Arrays, keine Allokation in Hot Loops (`MovementSystem`, `Pathfinder`, `FogSystem`),
  den `BinaryHeap` wiederverwenden. Messwert in den Soak-Test aufnehmen.

## 5. Phasen (jede mit Abnahmekriterium; erst weiter, wenn grün)

### Phase 1: Umgebung und Gerüst
- Godot 4.5.1 (headless Linux plus Export-Templates) installieren. Im Container ist **kein** `godot` vorhanden.
  Download von den GitHub-Releases (`godotengine/godot`) oder per `read_documentation` die Netzwerkfreigabe klären.
  `xvfb-run` für Screenshots.
- `project.godot` (Name, 640×360, Stretch, Nearest, Snap, `gl_compatibility`, InputMap für alle C&C-Tasten), Autoload `App`,
  leere Szenen, Test-Runner aus chronos7 übernehmen und anpassen.
- `stellar-dominion-godot/CLAUDE.md` anlegen (Befehle, Architektur, Port-Regeln aus §4).
- **Abnahme:** `godot --headless --path stellar-dominion-godot -s tests/run_tests.gd` läuft mit einem Dummy-Test grün, und das Projekt startet ein schwarzes 640×360-Fenster.

### Phase 2: data und Golden-Trace-Werkzeug
- `src/data/*.js` → `scripts/data/*.gd` (const Dictionaries/Arrays, Namen und Werte identisch).
- `tools/golden/make_traces.mjs` (Node, importiert `../../stellar-dominion/src/sim/index.js`). Ausgabe pro Mission 1–8:
  - `map`: Hashes (FNV-1a) über `terrain`, `resource`, `springs`, `decor`, `zones`
  - `trace`: Lauf mit `difficulty:'normal'`, `aiForHuman:true` über 10.800 Ticks (3 min). Alle 60 Ticks ein Hash über
    (tick, sortierte Units: id/type/owner/x,y auf 1e-4 gerundet/hp, Buildings: id/type/owner/hp, Credits aller Spieler)
    plus die Event-Typzählung
  - Ergebnis in `tests/golden/mission_<n>.json`
- **Abnahme:** Die Data-Tabellen sind per Test vollständig (Anzahl und Schlüssel identisch zu einem JSON-Dump aus JS), und die Golden-Dateien sind erzeugt.

### Phase 3: Simulation (größter Block, ~5.000 Zeilen JS)
Reihenfolge, jeweils mit portierten Tests:
1. `core` (rng, noise, geometry, bits-Helper) → `test_rng` (Wertefolgen gleich JS)
2. `map` (GameMap, MapGenerator, zones) → `test_maps` + **Karten-Hash == Golden für alle 8 Missionen** (Pflicht, sonst passt das gebackene Terrain nicht)
3. `path` (BinaryHeap, Pathfinder) → `test_pathfinding`
4. `entities`, `systems` (Movement, Combat, damage, targeting, Harvest, Economy, Production, Fog, Beast, Deploy, Dropship, Mission, Order, entering, navigation, spawning)
5. `commands/CommandHandler`, `ai/*`, `setup/MissionSetup`, `World`, `SimulationApi` + `sim/index`-Fassade (`create_world(mission_def, opts)`)
6. Tests portieren: `gameplay`, `production`, `simulationApi`, `soak` (Standardlauf gekürzt, voller 15-Minuten-Soak per Flag `--long`)
- **Abnahme:**
  - Karten-Hashes aller 8 Missionen sind exakt gleich.
  - Trace-Hashes stimmen mindestens für die ersten 60 s exakt. Weicht ein Trace später ab, dokumentiert der Agent den ersten
    abweichenden Tick und weist nach, dass nur Gleitkomma-Rauschen (`sin`/`atan2`/`sqrt`) die Ursache ist, kein Logikfehler.
    Dazu dienen ein Diff der Entity-Listen am Abweichungs-Tick und Vergleichsläufe.
  - Soak KI gegen KI: alle 8 Missionen ohne Fehler, Sieg/Niederlage-Muster wie in JS (Normal: KI-Stellvertreter gewinnt 1, 3, 4, 6, 7).
  - ≤ 3 ms pro Tick im Mittel auf M8.

### Phase 4: Asset-Bake aus dem JS-Code
`tools/bake/*.mjs` (Node + Playwright, Chromium ist vorinstalliert; Laden per `createRequire(import.meta.url)('playwright')`).
Die Seite importiert `stellar-dominion/src/gfx/**` direkt. Vorlage ist `stellar-dominion/tools/gfx-preview/shoot.cjs`.
- Fahrzeuge und Flieger: 16 Facings × Frames × Teamfarben (blau, rot, orange, lila; Neutral/Bestie) inklusive Erntefahrzeug-Füllstände und Geschütztürme (`HEAD_MODELS`)
- Infanterie: 8 Facings × 6 Frames (0–3 Gehen, 4 Feuer, 5 Idle) × Teamfarben, alle Trupp-Typen
- Gebäude (inklusive Bauzustände und Varianten, die `buildingPainters.js`/`WorldRenderer.js` nutzen, prüfen), Mauern (Nachbarschaftsvarianten), Kristalle, Quellen, Bestie, Projektile, Explosionen (Größe 1–4), Rauch, Brandflecken, Decals, Doodads
- Icons der Sidebar, Cursor, UI-Kit-Elemente, Planeten (Rotationsframes je Biom) und Sternfeld, Logo
- Pixel-Font → Glyphen-PNG + `.fnt` (oder ein `FontFile` per Skript)
- Terrain pro Mission: `TerrainRenderer.render(map)` → `base.png`, `liquid_mask.png`, Minimap-Farben, `meta.json` (Biom, `crystalKey`, Liquid-Art)
- Jede Ausgabe ist ein Atlas-PNG mit JSON (Rechteck und Anker `ox/oy` pro Frame). Der Bake ist deterministisch, ein zweiter Lauf ergibt bitgleiche Dateien.
- Wird die Gesamtgröße zu groß (Ziel ≤ 25 MiB `.pck` für den Web-Export), nur in Graustufen/Maske backen und die Teamfarbe per Palette-Swap-Shader färben.
  Entscheidung nach Messung, mit Begründung in `CLAUDE.md`.
- **Abnahme:** Die Vorschau-Szene `tools/sprite_sheet.tscn` zeigt alle Atlanten. Ein Screenshot-Vergleich mit `gfx-preview/sheet_units.js` ist visuell gleich.

### Phase 5: Laufzeit-Grafik in Godot
- `world_view.gd`: Terrain-Textur, Kristalle (aus `map.resource`, neu bei `resource_version`), Gebäude, Einheiten (Sprite-Pool je Entity,
  Facing-Index wie `facingIndex`), Höhe `z * ALTITUDE_DRAW_FACTOR`, Tiefensortierung wie `WorldRenderer.js`, Mündungsfeuer,
  Auswahlklammern und Lebensbalken, Platzierungsraster, Rang-Sterne
- Nebel: `Image` aus `fog.explored/visible`, nur bei `fog.version` neu, weiche Kanten per Shader
- Minimap (`Minimap.js`) inklusive Rauschen ohne Radar und `minimap_to_tile`
- Effekte: `EffectsSystem`, `EventEffects`, `AmbientEmitters` als GDScript-Logik über den gebackenen Frames (gfx-seitig darf `randf` verwendet werden, die Sim nicht)
- Wasser/Lava: `LiquidAnimator` als Shader auf der Liquid-Maske
- **Abnahme:** Die Shot-Szene (`--shot=game --mission=1 --tick=600`) liefert einen Screenshot, der dem JS-Spiel zum gleichen Tick sichtbar entspricht (beide Screenshots nebeneinander ablegen).

### Phase 6: Audio
- `tools/bake/audio.mjs`: Alle `SFX_NAMES` per `OfflineAudioContext` aus `sfx-recipes.js` rendern. Randomisierte Rezepte bekommen 3 Varianten.
  Als WAV ausgeben, mit `ffmpeg` (falls vorhanden) nach OGG. Ausgangspunkt ist `tools/audio-preview/verify.mjs`.
- Musik: Pro `TRACK_KEY` (Biom, Menü, Sieg, Niederlage) den Sequencer für eine nahtlose Schleife rendern, aufgeteilt in Stems nach Intensität.
  Vorher in `music.js` prüfen, welche Spuren `setIntensity` steuert. `music_player.gd` blendet die Stems nach der Intensität über.
- Stimme: `voice.gd` nutzt `DisplayServer.tts_get_voices_for_language("de")` + `tts_speak` mit Prioritäten wie `voice.js`. Fallback sind gebackene Chirps.
  Das Signal `line_spoken(key, text, priority)` für Untertitel feuert **immer**, auch ohne Backend (erledigt API-030).
- `director.gd`: Port von `director.js` (Drosselung, Stereo-Pan zur Kameraansicht in Tiles, adaptive Intensität), Busse `Master/Music/SFX/Voice` mit Ducking.
- **Abnahme:** `test_audio.gd` prüft, dass alle Keys eine Datei haben, keine Datei stumm oder übersteuert ist und der Director drosselt.
  Pegelprüfung wie in `verify.mjs`.

### Phase 7: UI, Eingabe, App
- Szenen nach `sceneNames.js`: Titel, Galaxie, Missionswahl (Codes), Briefing, Landung, Spiel, Debrief (Rating aus `missionRating.js`), Ende, Optionen, Hilfe, Credits
- Spiel-UI: Sidebar 144 px mit BuildColumn, PieMask (Fortschritts-Kuchen per `draw_polygon`), Credits und Energie, Minimap; HUD; MessageLog mit Untertiteln; PauseMenu
- `OrderResolver`, `GameController`, `Selection`, Modi und `Camera` portieren. Die Logik bleibt unverändert; Regeln fragt die UI über die Sim ab (`can_attack`, `can_enter`, `can_place`, …).
- Eingabe nach C&C 1 (siehe `helpContent.js`): Linksklick kontextabhängig, Rahmen ziehen, Doppelklick, Rechtsklick abwählen, Pfeiltasten, Strg/Shift+1–9,
  S, A, D, H/Pos1, Leertaste, +/-, P, Esc. Touch: Tippen, Zwei-Finger-Scrollen, Lange drücken. Cursor-Arten wie `gfx.ui.cursor`.
- `app.gd`: fester 60-Hz-Akkumulator in `_process` (unabhängig von der Physik-Tickrate, Tempo +/- multipliziert die Ticks pro Frame), Szenenwechsel,
  Settings und Fortschritt in `ConfigFile`, Debug-/Shot-Schalter über Kommandozeilen-Argumente statt `window.__sd`
- Tests: `orderResolver`, `gameController` portieren, dazu ein Playthrough-Test, der Menüs → Mission 1 → Bauen → Hotkeys automatisiert (Gegenstück zu `tools/e2e/play.mjs`)
- **Abnahme:** Alle 8 Missionen sind startbar. Der Playthrough-Test ist grün. Alle Tasten aus `helpContent.js` funktionieren. Keine Fehler und Warnungen im Godot-Log.

### Phase 8: Export, Doku, Abschluss
- `tools/export_web.sh` nach dem Vorbild von chronos7 (Preset Web ohne Threads, gzip+Base64-Shim, max. 32 MiB pro Datei), dazu Linux- und Windows-Export
- `stellar-dominion-godot/CLAUDE.md` vervollständigen: Befehle, Architektur, Abweichungen vom JS-Original, offene Punkte
- Abschluss-Review mit `arxitect:architecture-review`. Kritische Befunde beheben.
- **Abnahme:** Der Web-Build lädt im headless Chromium ohne Konsolenfehler und Mission 1 lässt sich spielen. Alle Tests sind grün. Das Review ist freigegeben.

### Danach (nicht Teil des Ports)
Offene Punkte aus `stellar-dominion/CLAUDE.md` angehen: Balance, Produktion pausieren, Infanterie überrollen, WASD, API-017
(`issue()` mit Ablehnungsgrund), OO-008 (`WeaponMount`), String-Vokabulare als Enums. Erst danach dürfen die Golden Traces neu erzeugt werden.

## 6. Parallelisierbarkeit

Nach Phase 2 können **Phase 3 (Sim)** und **Phase 4/6 (Bake Grafik und Ton)** parallel laufen, denn sie haben keine gemeinsamen Dateien.
Phase 5 braucht 3 und 4, Phase 7 braucht 3, 5 und 6.

## 7. Risiken und Gegenmaßnahmen

| Risiko | Gegenmaßnahme |
|---|---|
| Gleitkomma-Drift JS ↔ Godot (libm) | Golden Traces mit exakter Kartenprüfung; Drift im Verlauf begründen und dokumentieren statt verstecken |
| Instabiles `sort_custom` | Tiebreak per id überall, Review-Checkliste |
| Sim zu langsam in GDScript (besonders Web) | statische Typen, Packed Arrays, Profiling im Soak-Test, Pfadsuche pro Tick budgetieren |
| `.pck` zu groß für den Web-Export | Palette-Swap statt Bake pro Teamfarbe, OGG mit niedriger Bitrate, Größe in Phase 4 messen |
| Keine deutsche TTS-Stimme | Chirp-Fallback, Untertitel immer |
| Bake-Seite weicht vom echten Spiel ab (anderer Canvas-Pfad) | Bake ruft exakt die Facade-Funktionen aus `src/gfx` auf und importiert keine Kopien |

## 8. Arbeitsregeln

- Auf dem vorgegebenen Session-Branch arbeiten, kleine Commits pro Teilphase; vor jedem Commit alle Godot-Tests grün.
  Am JS-Projekt keine Änderungen, nur neue Werkzeuge unter `stellar-dominion-godot/tools/`.
- Commits mit den Attribution-Zeilen laut Session-Vorgabe, keine Modellbezeichner in Code oder Commits.
- Spieltexte deutsch, Bezeichner englisch (snake_case nach GDScript-Stil).
- Nach jeder Phase `stellar-dominion-godot/CLAUDE.md` aktualisieren (Stand, offene Punkte).
