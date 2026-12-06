# STELLAR DOMINION (Godot-Port) – Hinweise für Claude

Port des Browser-RTS (JS, siehe Hinweis unten) nach Godot 4.5.1, GDScript mit statischen Typen, Renderer
`gl_compatibility`, 640×360-Pixel-Art, deutsche Oberfläche. Plan: `docs/GODOT_PORT_PLAN.md`.

> **Das JS-Original ist aus dem Repo entfernt.** Letzter Stand mit dem JS-Projekt `stellar-dominion/` (Browser-RTS): Commit `be0efcb7` (Git-Historie bleibt erhalten).
> Die Bake-/Golden-/Vergleichswerkzeuge unter `tools/` erwarten das JS-Projekt unter `<Repo-Wurzel>/stellar-dominion-js/` (alle Verweise `stellar-dominion-js/…` in Kommentaren und Werkzeugen meinen diesen Pfad).
> Wiederherstellen für Neu-Bake oder Golden-Traces: `git archive be0efcb7 stellar-dominion | tar -x -C /tmp && mv /tmp/stellar-dominion <Repo-Wurzel>/stellar-dominion-js`
> (dann `npm install` dort). Gebakte Assets (`assets/`) und Golden Traces (`tests/golden/`) sind eingecheckt; für Spiel, Tests und Export wird das JS-Projekt nicht gebraucht.
> Der Ordner hieß bis dahin `stellar-dominion-godot/`; der Release-Tag des Windows-Builds ist `stellar-dominion-latest`.
Das JS-Projekt war Referenz, Bake-Quelle und Orakel für die Golden Traces (nur noch in der Git-Historie). `rostfall/`, `chronos7/` nicht anfassen.

## Befehle

```bash
godot --headless --path . --import                 # nach Asset-Änderungen
godot --headless --path . -s tests/run_tests.gd    # alle Tests (muss grün sein; --long für den vollen Soak)
godot --path .                                     # spielen (Titel); --scene=<name> --mission=N startet direkt in eine Szene
tools/smoke.sh                                     # Rauchtest: jede Szene einmal gerendert (xvfb) und live, Bilder in /tmp/sd_smoke
xvfb-run -a godot --path . --rendering-driver opengl3 -- --shot=scene --scene=game --mission=1 --steps="ff:840,deploy,ff:240,build:power,ff:900" --out=/tmp/g.png
node tools/compare/js_shots.mjs ../stellar-dominion-js/dist/index.html /tmp/js_shots   # JS-Referenzbilder (NODE_PATH=/opt/node-tools/node_modules)
xvfb-run -a -s "-screen 0 1280x720x24" godot --path . --rendering-driver opengl3 -- --shot=game --mission=1 --tick=600 --out=/tmp/s.png
node tools/golden/make_traces.mjs                  # Golden Traces aus der JS-Sim → tests/golden/
```

Godot 4.5.1 liegt unter `/usr/local/bin/godot`. Nach neuen `class_name`-Skripten einmal `godot --headless --path . --import`
laufen lassen (Klassen-Cache), sonst melden Tests „Identifier not declared“. Ohne Cache-Neuaufbau keine `pkill -f`.

## Schichten (wie `CONTRACT.md` des JS-Projekts)

```
app ──► ui ──► gfx ──► sim (nur Read-Model: SimView, Entities, BuildOption, GameMap) ──► data
 │       └──► sim                    ui/app erreichen sim NUR über SimView/SimulationApi (kein systems/ai/commands/setup/core/path/SimWorld)
 └──► audio ──► data                 audio kennt nur Ereignis-Dictionaries; ui nutzt Audio nur über die Ports `UiSounds`/`MusicPort`/`Announcer`/`MissionAudioPort` (Adapter in app)
```

Innerhalb von `ui` gilt eine azyklische Ordnung der Unterpakete (`UI_PACKAGES` in `tests/test_architecture.gd`):

```
scenes ──► game ──► input ──► ports          ports  = Schnittstellen (Null-Objekt-Basisklassen) und Szenenparameter, Blatt
   │         ├────► widgets ─► ports         common = Layout, Frames, Backdrop, Logo, Hilfetexte, Abspann, Blatt
   │         └────► common                   widgets/input kennen nur ports; game kennt ports/common/widgets/input
   └──► ports, common, widgets, input       scenes kennt alle
```

Auch `scripts/sim` hat eine azyklische Ordnung seiner Unterordner (`SIM_PACKAGES` im Architekturtest, samt Vollständigkeits-/Zyklentest):
`core`, `entities` sind Blätter; `map` ► `core`; `path` ► `core`, `map`; `systems` ► `core`, `entities`, `map`, `path` (über `world.map`/`world.pathfinder`; die Typnamen `GameMap`/`Pathfinder` stehen dort nicht);
`commands`, `ai` ► `systems` (+ `core`, `entities`; `map`/`path` mittelbar); `setup` ► alles bis auf `commands`. Die Wurzel (`Sim`, `SimView`, `SimulationApi`, `SimWorld`) steht darüber; einzige Rückkante ist bewusst `SimWorld`
(Aggregatwurzel: hält Karte, Entities und Systeme, die ihrerseits die Welt bekommen; `SIM_HUB_CLASSES`) – nur `systems`, `ai`, `commands`, `setup` dürfen sie nennen (Positivliste `SIM_HUB_USERS`; die Blätter `core`, `entities`, `map`, `path` nie);
`Sim`/`SimView`/`SimulationApi` darf kein Unterordner nennen.

Auch `scripts/gfx` ist zweigeteilt (`GFX_PACKAGES` im Architekturtest, samt Vollständigkeits-/Zyklentest und Gegenprobe des Detektors): `gfx/kit` ist das Zeichenwerkzeug
(`UiPainter`, `UiCursors`, `PixelFont`, `TextStyle`, `SpriteAtlas`/`AtlasFrame`/`SpriteBank`, `GfxPalette`, `GfxMath`, `PlanetSprite`/`PlanetOptions` samt Planeten-Shader, `DrawLayerNode`)
und kennt weder `gfx/world` noch irgendeine Sim-Klasse (nur `data`); `gfx/world` (`WorldView`, `*Renderer`, `RenderContext`, `EffectsSystem`/`EventEffects`/`AmbientEmitters`, `Minimap`, `FogLayer`, `DecalLayer`,
`TerrainAssets`, `UnitVisuals`, Nebel-/Flüssigkeits-Shader) zeichnet das Read-Model mit dem Werkzeug aus `kit`. Direkt in `scripts/gfx` liegen keine Skripte.

`app/dev/` (ShotDirector, Beispieldaten der Nachbesprechung) ist per `exclude_filter` aus allen Exporten ausgeschlossen; `Boot` lädt es nur dynamisch über den Pfad, wenn es existiert (`--shot`, `--scene=debrief`). Kein anderes Skript benennt `ShotDirector` (Test).

`gfx`/`audio` rufen nie `step`/`issue`/`drain_events` der Sim auf und kennen nur `SimView` (lesende Basis), nicht `SimulationApi`
(`SimulationApi extends SimView` + `step`/`issue`/`drain_events`, gehalten nur von `GameSession` (privat, Leser bekommen `GameSession.view: SimView`; `GameScreenModel` hält nur `SimView`)/ShotDirector/Tests;
auch `Sim` (Weltbau) kennen gfx/audio nicht); die UI gibt Befehle nur über den `issue`-Callable des `GameController` aus (einziger Aufruf: `ModeContext.issue_command`); `App`/`Boot` kennt nur app. `scripts/sim/**` und `scripts/data/**` (dort liegen außer den generierten Tabellen die handgepflegten Schlüsselkonstanten `SfxNames`/`VoiceLines`): kein `Node`,
`Engine`, `OS`, `Time`, `FileAccess`, `randf/randi`, `print`, `load/preload` (Test über beide Schichten; die Erkennung selbst hat Gegenproben mit synthetischem Quelltext, jeder Scan-Test zählt seine Dateien).
Alles prüft `tests/test_architecture.gd` (auch, dass jeder Ordner unter `scripts/` eine Regel hat, jedes Export-Preset `scripts/app/dev/*` ausschließt und Befehls-Dictionaries nur `Commands` baut).

## Port-Regeln Simulation (Determinismus)

- RNG mulberry32: nach jeder Operation `& 0xFFFFFFFF`; `Math.imul` → `(a*b) & 0xFFFFFFFF`; `>>>` auf maskiertem Wert. Helper `i32()/u32()` in `sim/core/bits.gd`.
- `Math.floor` → `floori()/floorf()`, nie `int()` bei negativen Werten. `Math.round` → `js_round()`.
- `Array.sort` ist in JS stabil, `sort_custom` nicht: Tiebreak per `id` oder eigener stabiler Merge-Sort.
- `Map/Set` → `Dictionary` (Einfügereihenfolge bleibt). Typed Arrays → Packed*Array.
- Ganzzahldivision: zwei `int` ergeben in GDScript eine Ganzzahl; Werte wo nötig als `float` führen.
- Entities: eigene Klassen mit snake_case-Feldern, Abbildung auf das Read-Model in `CONTRACT_GODOT.md`.
- Strings aus `protocol.js` bleiben wertgleich (Traces vergleichbar).
- Ziel: ≤ 3 ms pro Tick auf M8 (72²).

## Stand

- **Phase 1** (Gerüst): fertig. `project.godot`, Autoload `App`, Test-Runner, schwarzer 640×360-Start.
- **Phase 2** (Daten + Golden Traces): fertig. `scripts/data/*` generiert über `tools/golden/gen_data.mjs`;
  Traces in `tests/golden/` über `tools/golden/make_traces.mjs` (Node, nur die JS-Sim als Orakel).
- **Phase 3** (Simulation): fertig. `scripts/sim/**` ist ein zeilengetreuer Port; Einstieg `Sim.create_world()` → `SimulationApi`
  (`CONTRACT_GODOT.md`). Karten-Hashes und alle Zustands-Hashes (8 Missionen × 180 s) sind identisch zur JS-Sim,
  ~0,5–0,9 ms pro Tick. Tests: `test_trace`, `test_maps`, `test_rng`, `test_pathfinding`, `test_gameplay`,
  `test_production`, `test_simulation_api`, `test_architecture`, `test_soak` (nur mit `-- --long`).
  Hilfsklassen für Tests: `tests/sim_helpers.gd` (flache Testwelt), `tests/golden_util.gd` (FNV, Zustandsstring, Trace).

- **Phase 4** (Asset-Bake Grafik): fertig. `tools/bake/*.mjs` (Node + Playwright; ein kleiner statischer Server liefert das Repo, die Seiten
  importieren `stellar-dominion-js/src/gfx/**` direkt, kein Bundler nötig): `bake_sprites.mjs` (units, buildings, fx → `assets/sprites/*.png|json`),
  `bake_terrain.mjs` (`assets/terrain/m1..m8/{base,liquid_mask,minimap}.png`, `meta.json`, `liquid_<art>.png` mit 8 Frames), `bake_ui.mjs`
  (Icons, Cursor, Pixel-Font `assets/fonts/pixel_font.{png,json}`, Sternenfelder `assets/backdrops`, Planeten-Referenzbilder `tests/golden/planets`).
  Bake ist deterministisch (zweiter Lauf bitgleich). Alle 6 Teamfarben und alle 6 Kristallfarben sind direkt gebacken (gleiche Pixel
  werden dedupliziert): Sprites 3,7 MiB + Gelände 12 MiB; **kein Palette-Swap nötig**.
  Atlas-Format: `{pages:[{file,w,h}], frames:{key:[page,x,y,w,h,ox,oy,meta?]}, meta}`; Laufzeit-Zugriff über `SpriteAtlas`/`AtlasFrame`
  (`scripts/gfx/`). Schlüsselschemata stehen in `tools/bake/sprites_page.js`. Vorschau: `tools/sprite_sheet.tscn` (Screenshot-Vergleich mit
  `node tools/bake/js_sheet.mjs <out.png>` visuell gleich).
  **Planeten** werden nicht gebacken (96 Rotationsschritte × Größen × Seeds wären > 20 MiB): Phase 5 portiert `renderPlanet` als Shader
  und prüft ihn gegen die Referenzbilder in `tests/golden/planets/`. UiPainter (Panels, Buttons, Balken) wird in Phase 7 direkt in GDScript gezeichnet.

- **Phase 5** (Laufzeit-Grafik): fertig. `scripts/gfx/`: `WorldView` (Node2D, Einstieg `WorldView.create(sim, bank, font, view_size)`, `handle_event`, `advance(dt)`,
  `set_view(view_pixels, ViewOptions)`) zeichnet im Immediate-Mode in Kind-Layern: Gelände+Decals → Flüssigkeits-Shader → Objekte/Effekte → Nebel-Shader → Overlays.
  Dazu `SpriteBank` (Atlas-Zugriff), `DecalLayer` (Image-gestützt, gedrosselter Upload), `EffectsSystem`/`EventEffects`/`AmbientEmitters`,
  `FogLayer` (Ecken-Textur + Bayer-Dithering im Shader), `Minimap`, `PixelFont`, `UnitVisuals`, `GfxMath` (`hash2`/`bayer` wertgleich zum JS).
  Vergleich mit dem JS-Renderer: `node tools/bake/js_world_shot.mjs /tmp/js.png 1 600` gegen den Godot-Shot (Befehl oben) – visuell gleich.
  **Planeten** sind ein Shader (`shaders/planet.gdshader`, Node `PlanetSprite`): GLSL-Port von `renderPlanet` mit exaktem uint-Hash.
  `tools/check_planets.sh` (braucht xvfb/OpenGL, nicht headless) vergleicht alle 7 Biome gegen `tests/golden/planets/*_64.png`: 100 % pixelgleich.
  Paletten (`palette.gd`) werden von `tools/golden/gen_palette.mjs` erzeugt. Test: `test_gfx` (Hilfen, Font-Maße, Paletten).

- **Phase 6** (Audio): fertig. `node tools/bake/audio.mjs [--only=sfx|voice|music] [--verify]` bakt aus dem JS-DSP nach `assets/audio/`
  (84 SFX-Dateien, 27 Chirps, 13 Musik-Tracks als Stems; OGG 5,2 MB gesamt, ≤ 6 MiB geprüft; Bake bitgleich, ~7,5 min). `manifest.json` hält
  Pfad/SHA256/Pegel je Datei. `scripts/audio/`: `AudioService` (Node; Busse Master/Music/SFX/Voice mit Ducking), `SfxPlayer` (24 Stimmen),
  `MusicPlayer` (Stems per `AudioStreamSynchronized`, Intensität blendet Drums/Lead), `VoiceAnnouncer` (deutsche Texte 1:1, TTS-Backend mit
  Chirp-Fallback, Untertitel immer), `SoundDirector` (Port von `director.js`, Datei `sound_director.gd`). Abweichungen: kein 4-Takt-Intro, feste Lead-Aufnahme je Track,
  Master-Lautstärke nach dem Kompressor. Test: `test_audio`. Ungetestet: echte TTS-Stimme, `AudioStreamSynchronized` im Web-Build.
- **Phase 8 (Teil)**: `export_presets.cfg` (Web ohne Threads, Linux, Windows; `include_filter="*.json"`), `tools/export_web.sh` (gzip+Base64-Shim, je Datei < 32 MiB;
  aktuell .pck ≈ 12 MB), `tools/web_smoke.mjs` (Web-Build im headless Chromium, scheitert bei Konsolenfehlern).

- **Phase 7** (Oberfläche): fertig. `scripts/ui/widgets/` (UiWidget, UiButton, UiSlider, UiChoice, UiTextField, WidgetGroup mit Hover/Fokus/Klänge),
  `scripts/ui/common/` (Frames, Backdrop, Logo mit Glanz-Shader, HelpContent wortgleich, OptionsPanel, CreditsBlock),
  `scripts/ui/scenes/` (`UiScene` ► `MenuScene` ► Titel, Galaxie, Missionswahl mit Codes, Briefing, Debrief, Ende, Optionen, Hilfe, Credits;
  `LandingScene` mit Planet im SubViewport, `GameScene`; `Services` bündelt Audio/Einstellungen/Fortschritt/Zeichenmittel, `SceneNavigator` ist die Wechsel-Schnittstelle),
  `scripts/ui/game/` (`GameScreenModel` = Spielablauf ohne Zeichnen: Sitzung, Kamera, Auswahl, Controller, Seitenleiste, Pausenmenü, Tempo/Pause, Missionsende;
  `Sidebar`/`SidebarView`, `BuildColumnView`, `HudView`, `PauseMenu`). Gezeichnet wird in `_draw()` über `DrawLayer`-Knoten (Z: Hintergrund 0, Planeten 1,
  Vordergrund 5; Spiel: HUD 1, Seitenleiste 2, Menü 3) mit `UiPainter`/`PixelFont`, keine Godot-Theme-Widgets.
  `scripts/app/`: `App` (Autoload, Composition Root: Settings, CampaignProgress, AudioService, `SceneManager` mit Überblendung, `CursorLayer` mit Pixel-Cursor,
  Fokusverlust/Mausaustritt), `AudioServicePort` (UiAudioPort ► AudioService), `SceneFactory`, `Boot`. Schalter nach `--`: `--scene=<name>`, `--mission=N`, `--back=<szene>`,
  `--fresh` (eigene Einstellungs-/Fortschrittsdateien), `--shot=scene|game|planet` (`ShotDirector`; Schritte `--steps=ff:N,deploy,build:<item>,select:<typ>`).
  Tests: `test_playthrough` (echte `InputEvent`s über `InputMapper`: Titel → Galaxie → Briefing → Landung → Spiel → MBF entfalten → Kraftwerk bauen/platzieren →
  alle Hotkeys und Mausaktionen der Hilfe; alle 8 Missionen; Missionsende → Debrief), `test_ui_scenes` (Widgets, Szenen, Codes, Manager), Hilfsaufbau `tests/ui_harness.gd`.
  Wichtig: ein `SCRIPT ERROR` mitten in einem Test bricht nur diese Testfunktion ab und zählt NICHT als Fehlschlag – Protokoll immer auf „SCRIPT ERROR“ prüfen.
  `SceneNames` und `GameLoop` liegen jetzt in `ui` (ui darf `app` nicht kennen). (Die Ports liegen seit Paket 3a in `ui/ports`, `AudioServicePort` heißt dort `ServiceUiSounds`/`ServiceMusicPort`/`ServiceMissionAudio`.)
  Abweichungen vom JS: Titel-Logo/Credits-Techzeile „Godot 4 · GDScript · gebackene Pixel-Assets“; Pausenmenü/Seitenleiste ignorieren Tastatur-Aktivierung (im JS sprang
  der Widget-Fokus der Leiste auf Leertaste/Enter an); der Landeplanet wird in einem 160-px-SubViewport gezeichnet und mit Nearest hochskaliert; Planeten-Shader multipliziert
  `COLOR` (Abdunkeln gesperrter Galaxie-Planeten über `modulate`); Radar-Rauschen nutzt exakte 64-Bit-LCG (JS rechnet in Doubles, daher anderes Muster).

- **Phase 8** (Export, Doku, Review): fertig. Web-Build (`tools/export_web.sh`, `.pck` ≈ 11,5 MiB, `.wasm` 38 MB → je gzip+Base64 < 12 MB) lädt im headless Chromium
  ohne Konsolenfehler und spielt Mission 1 bis ins Spiel (`node tools/web_smoke.mjs build/web_artifact /tmp/w.png --play`). Linux (82 MB) und Windows (109 MB) exportieren.
  **Abschluss-Review** (`arxitect:architecture-review`, drei Reviewer): 0 kritische Befunde; Schichtgrenzen halten auch gegen eine Prüfung über die Textsuche hinaus.
  Formal CHANGES_REQUESTED wegen der Warnungsschwelle (4 + 4 + 11). Behoben: Architekturtest gehärtet (ui ↛ audio, gfx/audio ↛ Sim-Steuerung, Autoload nur in app,
  Ordnerregel, strengere Sim-Reinheit), veraltete Kommentare, `GameSession.sim_time` aus der Sim-Uhr, `SimulationApi.OWNER_ANY`.
  **Nacharbeit Paket 1** (alles hash-neutral, Traces unverändert): `SimView` (lesend) / `SimulationApi extends SimView` (CA-001); typisierte `BuildOption` statt
  Dictionaries (OO-003); `is_building` als einziges Klassifikationsfeld, Flags `Building.is_wall/is_walkable/is_dock/is_repair_pad`, `Unit.is_deployer` statt
  wiederholter `def.get(...)`-Abfragen (OO-004); `StableSort.by_key` statt dreifachem decorated sort (OO-014); `sim_facade.gd` → `sim.gd`, `despawn` entfernt,
  `Sim.OPT_*` mit Warnung bei unbekannten Optionen; `BuildColumn.click_option` nimmt `issue` als Callable (ein Befehlsweg).

  **Nacharbeit Paket 2** (gfx + audio, bildgleich: alle 11 Szenen, 16 Zusatzbilder, 2 Spiel-Shots und 7 Planeten pixelgleich zu vorher):
  *gfx*: `WorldView` (225 statt 584 Zeilen) nur noch Ebenen, Culling, Y-Sortierung; `TerrainAssets` lädt/hält die Geländedateien (`TerrainAssets.load_mission`),
  gezeichnet wird von Zeichnern mit gemeinsamer Schnittstelle `EntityRenderer.draw(canvas, entity, origin)` (`BuildingRenderer`, `UnitRenderer` mit
  Zuordnung `drawer`-Name → `VehicleRenderer`/`InfantryRenderer`/`BeastRenderer`, `AirUnitRenderer`, `OverlayRenderer`) plus `CrystalFieldRenderer`/`ProjectileRenderer`;
  gemeinsamer lesender Zustand `RenderContext`. `DrawLayerNode` (gfx) ersetzt `WorldView.Layer` und `ui/scenes/draw_layer.gd`. Fabriken statt Zweiphasen-Init:
  `WorldView.create(...)`, `PlanetSprite.create(biome, size, opts)` (+ `place_at`, `quantize_rotation`, `diameter` nur lesbar). `draw_brackets` (seit Paket 8 `draw_selection_brackets(canvas, Rect2, color)`)/`draw_health_bar` → `UiPainter`.
  Enums statt Strings: `PixelFont` nutzt `HorizontalAlignment`, Schatten `Color` (`PixelFont.NO_SHADOW`), `UiPainter.PanelStyle`/`ButtonState`, `SpriteBank.SmokeTone`
  (Atlas-Schlüssel unverändert), `UiCursors.Kind.*` (`StringName`); `UiPainter.col` → `color_named`. `team` → `team_color`. `SpriteAtlas.frame` liefert für unbekannte
  Schlüssel einen magentafarbenen 8×8-Platzhalter und warnt einmal je Schlüssel (`missing_keys()` zum Prüfen).
  *audio*: `DirectorSink` (Null-Objekt; `ServiceDirectorSink` im Spiel, Rekorder in Tests) statt acht Callables im `SoundDirector`; `VoiceAnnouncer.say` liefert `SayResult`
  (`SPOKEN`, `QUEUED`, `COOLDOWN`, `DISABLED`, `NO_BACKEND`, `UNKNOWN_KEY`, `BUSY`) und warnt einmal bei unbekanntem Schlüssel, `SfxPlayer.play` ebenso; Namenskonstanten `SfxNames`/`VoiceLines`
  (in `scripts/data/`, von Hand gepflegt und gegen `manifest.json` geprüft – nur dort dürfen auch ui/app sie nutzen); `Volumes` (master/music/sfx/voice, Standardwerte des Audiodienstes; `SettingsPort.SCHEMA` führt dieselben Zahlen als Literale, `test_audio` prüft die Gleichheit,
  `Settings.DEFAULTS` verweist darauf) und `AudioService.apply_settings(volumes, voice_enabled)`; Dateien `director.gd` → `sound_director.gd`, `voice.gd` → `voice_announcer.gd`.
  Bewusst unverändert: `EffectsSystem`-Partikelarten bleiben eine Tabelle/`match` (Hotpath, bis 1600 Partikel), Musik-Schlüssel sind noch Literale.

  **Nacharbeit Paket 3a** (ui/app, bildgleich: alle 11 Szenen und 5 Zusatzbilder pixelgleich zu vorher, 215 Tests):
  *Pakete*: `ui/ports` (UiSounds, MusicPort, MissionAudioPort, SettingsPort, ProgressPort, SceneNavigator, SceneNames, InputState, InputReceiver, WorldViewPort,
  `MissionParams`/`DebriefParams`/`BackParams`) und `ui/common` (Layout, Frames, …) sind Blätter; `OptionsPanel` liegt in `ui/widgets`; Matrix `UI_PACKAGES` im Architekturtest, keine Paketzyklen mehr.
  *Klang*: `UiAudioPort` ist dreigeteilt (`UiSounds`: hover/click/confirm/error/typing/select/ack_move/ack_attack; `MusicPort`: play/stop; `MissionAudioPort`: begin_mission/on_event/update/end_mission,
  `subtitle`, `announce`, `play_effect`); Adapter in app rufen `AudioService.sfx/voice/music` direkt, `AudioService.ui_*` ist entfernt. Widgets bekommen nur `UiSounds`.
  *Einstellungen*: `SettingsPort` mit typisierten Eigenschaften (`master`, `game_speed`, `edge_scroll` …), Schlüsselkonstanten (= Dateischlüssel, camelCase) und deklarativem `SCHEMA`
  (default/min/max/allowed); die Basis (Testattrappe) und `Settings` prüfen gleich, `Settings` ergänzt nur Laden/Speichern (`last_save_succeeded`). `App` übernimmt Audio-Einstellungen über `AudioService.apply_settings`.
  *Services*: `Services.new()` ist ohne Datei-E/A; `Services.create(...)` (App, Tests mit Rekorder) bzw. `Services.for_tests()` laden die Zeichenmittel. `SceneManager` baut Szenen über einen Callable
  (kein Zyklus Services ↔ Manager). `GameScreenModel(mission, GameScreenPorts, existing_session)` kennt weder `Services` noch `WorldView`/`Minimap` (`WorldViewPort`, Adapter `WorldViewAdapter` in der Szene;
  `SidebarView` bekommt die Minimap; seit 3b kennt `Sidebar` den `GameController` und die Ports, den Radar braucht es nicht mehr als Callable); `start()`/`shutdown()` verbinden/lösen Ereignisse, Untertitel und Einsatzklang (die Musik läuft bewusst weiter, siehe unten).
  *Szenen*: `SceneNavigator.go_to`/`go_to_immediately`; `SceneFactory.REGISTRY` ist die einzige Szenenliste (`SceneNames` hat nur Konstanten, ein Test prüft die Deckung);
  `SceneNames.MISSION_SELECT = &"mission_select"` (CLI nimmt auch `missionSelect`); `MenuScene.escape_target` und die Hooks `on_widget_handled`/`on_unhandled_event`; ungültige Szenenparameter melden `push_error` statt abzustürzen;
  `Services.mission(id)` meldet unbekannte Ids. *App*: `start(scene, params, ephemeral)`, `is_set_up()`, Warnung bei abweichendem `setup`; `Boot` lädt den ShotDirector nur dynamisch.
  *Namen*: `has_started/is_complete/next_mission_id/try_redeem_code (NO_MISSION)/last_save_succeeded`, `conquer(id, rating)` ohne Default, `InputState.is_action_held` (3b; vorher `is_key_down`), `InputMapper.on_focus_lost/on_pointer_left/on_touch_cancelled`;
  der Befehls-Callable der UI ist `(Dictionary) -> bool` (der Rückgabewert wird weitergereicht, Quittierungsklänge hängen nicht davon ab).

  **Nacharbeit Runde 2** (nach 3b; kleine Befunde der zweiten Review-Runde, 236 Tests, Bilder unverändert): siehe „Offene Punkte“ – dort steht, was behoben und was bewusst offen ist.
  **Nacharbeit Paket 4** (API-Design, bildgleich zu vorher, 248 Tests; Sim unberührt):
  *Enums statt Tags*: `UiCursors.Kind` ist ein echtes `enum` (`UiCursors.atlas_key(kind)` liefert den Atlas-Schlüssel; `CameraScroller.has_edge_cursor()` statt leerem Namen), `ContextOrder.Ack { NONE, MOVE, ATTACK }`,
  `PauseMenu.Page` (`open(start_page)`/`close()`, seit Paket 7), `Layout.Column` für `grid_column`, `MessageLog` nur mit `Protocol.MessageKind.*` (`INFO`/`VOICE` dort ergänzt, die Sim sendet sie nie).
  *Datensätze*: `MinimapLayout` (origin, size, scale) statt Dictionary, `Minimap.to_tile`/`WorldViewPort.radar_tile` liefern `Vector2` und `NO_TILE` (`WorldViewPort.has_tile`), `ChoiceOption` (UiChoice), `SliderSpec` (OptionsPanel),
  `MessageEntry` (text, kind, time_left, lines, `alpha()`), `PlanetOptions` (`with_seed`, `Clouds`, `atmosphere`) statt Dictionary für `PlanetSprite.create`.
  *Stille Rückfälle*: `PlanetSprite.create` warnt bei unbekanntem Biom; `SettingsPort`-Setter lassen bei ungültigem Wert den bisherigen stehen und warnen (`try_coerce` → `null` bei ungültig, `coerce` = Standard für das Laden und prüft den Schlüssel);
  `MusicPlayer.play` meldet unbekannte Tracks einmal je Schlüssel (`unknown_keys()`); `UiPainter.color_named` meldet unbekannte Namen einmal (`push_error`) und liefert Magenta.
  *Zweiphasen-Init*: `EffectsSystem(…, can_decal)` im Konstruktor, `AudioService.create()`, `SfxPlayer.create(manifest, bus, clock)`, `MusicPlayer.create(manifest, bus)`; `play`/`apply_settings` ohne Aufbau melden `push_error` statt abzustürzen.
  *Widgets*: `is_enabled()`/`is_visible_now()` einzige Lesestellen (`set_enabled`/`set_visible`), `UiWidget.handle_key`, `WidgetVisualState` per `hovered()/held()/focused()` bzw. benannte Felder, `UiTextField` prüft `on_submit`, `WidgetGroup.hover/pressed/focus/time` nur lesbar (`set_focus`).
  *Namen*: `color_name` (Parameter), `RenderContext.color_name_of`, `GfxPalette.team_color_of`; `DirectorSink.play_music/set_music_intensity`, `VoiceAnnouncer.enabled` (nur Eigenschaft), `MissionAudioPort.line_spoken`; `Selection.set_ids(Array[int])`,
  `Array[String]` bei `SpriteAtlas.keys/missing_keys`, `SfxPlayer.unknown_names`, `VoiceAnnouncer.unknown_keys`; `Services.create(ports, TitleStart, Storage)`.
  **Nacharbeit Paket 6** (API-001 lange Parameterlisten, bildgleich zu vorher; Sim unberührt):
  `TextStyle` (gfx, unveränderlich: `color`, `align`, `shadow`, `scale`; Fabriken `plain(color)`/`shadowed(color)`, `with_color/align/shadow/scale`; `with_align`/`with_scale` merken ihre Ergebnisse) ersetzt die Positionsparameter von
  `PixelFont.draw(canvas, text, pos: Vector2, style)` und `draw_wrapped(canvas, text, pos, max_width, style)` (alte Signatur entfernt; `NO_SHADOW` → `TextStyle.NO_SHADOW`, UI-Schatten `TextStyle.UI_SHADOW` = `Frames.SHADOW`).
  `UiPainter.plain("amber")`/`shadowed("amber")` liefern je Paletten-Name einen gemeinsamen Stil (kein Allokieren je Bild); `EffectsSystem` baut den Stil schwebender Texte einmal beim Erzeugen.
  `Frames.draw_window(canvas, painter, Rect2, title)`, `Frames.draw_dashed_line(canvas, from, to, DashStyle)` (`DashStyle`: Farbe, Strich, Lücke, Verschiebung, in `ui/common`).
  `VoiceAnnouncer(backends, host: VoiceHost)` statt vier Callables: `VoiceHost` (Null-Objekt: `now/volume/on_speak_started/on_speak_ended`), `ServiceVoiceHost` verbindet mit dem `AudioService`; Tests mit `RecordingVoiceHost`.
  Bewusst unverändert: `SpriteBank.vehicle` (Hotpath, Aufruf je Fahrzeug und Bild) und `EffectsSystem.smoke` (siehe „Offene Punkte“).

  **Nacharbeit Paket 5a** (Struktur sim/gfx/audio/Architekturtest, bildgleich: alle 11 Szenen und 14 Zusatzbilder inkl. Spiel-Shots Mission 1/4/6 mit `select:tank` pixelgleich zu `git archive HEAD`; Golden Traces unverändert grün, Soak `--long` grün; 257 Tests):
  *Typ-Klassifikation (OO-004)*: `EntityClass` (`scripts/data`, statisch, arbeitet auf der Definition statt auf Instanzen: `is_air/is_infantry/is_vehicle/is_beast/is_harvester/is_deployer/is_capturer/is_dropship/is_scripted/is_untargetable`
  für Einheiten, `is_wall/is_walkable/has_dock/is_repair_pad/is_radar/is_base_anchor` für Gebäude, `move_class`, `MOVE_*`) ersetzt alle `def["move"] == …`/`def.get("wall")`/`def.get("special") == …`-Abfragen in sim, gfx und audio;
  `Unit._init`/`Building._init` leiten ihre Flags daraus ab (ein Test prüft Gleichheit für alle Typen).
  *Sichtbarkeit (OO-003)*: `SimView.can_see(player, entity)` (seit Paket 8 reicht es nur an `FogSystem.can_see` durch) ist die einzige Nebelregel (eigene/verbündete immer; Gebäude ab erkundeter MITTE; Einheiten auf sichtbarem Feld, Position auf die Karte geklemmt; Spieler ohne Nebelzustand sieht alles),
  `SimView.is_marked_on_radar` zusätzlich ohne getauchte feindliche Einheiten. `WorldView._collect_visible`, `Minimap.refresh` (Pixelschleife auf dem Rohlayer bleibt) und `GameController._visible_target` rufen sie.
  Bewusst vereinheitlichte Randunterschiede (in allen Bildern ohne Pixelwirkung): Minimap prüfte Gebäude an der Ecke statt Mitte, `GameController` behandelte Verbündete wie Gegner, Minimap blendete bei fehlendem Nebelzustand Gegner aus.
  *Pakete (CA-004)*: `OWNER_ANY` liegt in `Const`; `MapGenerator` wanderte von `sim/map` nach `sim/setup` (löst den Zyklus map↔path); `SimOptions` (Optionsschlüssel, `Sim.OPT_*` bleibt als Alias) löst setup↔Fassade; `SIM_PACKAGES`-Matrix siehe oben.
  *CA-005*: `SceneManager._go` prüft nicht mehr `SceneFactory.has_scene`; der Builder meldet unbekannte Szenen (`SceneFactory.create`: `push_error` + `null`); `_swap` baut zuerst und räumt die alte Szene erst bei Erfolg ab (sonst bleibt sie stehen).
  *CA-003*: `TextMetricsPort` (ui/ports: `text_width`, `wrap_text`; Null-Objekt ohne Umbruch), Adapter `PixelFontMetrics` (ui/scenes, gebaut in `GameScene._ports_for`); `GameScreenPorts.text` ersetzt `painter.font.wrap_text` im `MessageLog`.
  `GameScreenPorts.painter` bleibt nur fürs Zeichnen (Pausenmenü).
  *OO-007*: `AiProfile.make` liefert eine `AiProfile`-Instanz mit benannten Feldern (`apply_overrides` für die camelCase-Schlüssel des Stellvertreter-Profils), `PlayerStats` (sim/entities; `record_loss/record_kill`; seit Paket 8 ohne `to_dict()`: `snapshot()` und die Felder selbst) ersetzt die 7-Schlüssel-Dictionaries von `SimView.stats` (der Trace-Hash nutzt Statistik nicht).
  *OO-011/012*: `WorldView._add_layer` statt `_layers[1]/[3]`; tote Kamerahelfer (`Camera.altitude_px`, `tile_to_screen_elevated`, `screen_to_world_px`, `world_px_to_screen`, `ALTITUDE_DRAW_FACTOR`) entfernt, `Camera` rundet über `GfxMath.js_round`;
  `AlliancePalette` (ui/common) benennt die Rohfarben des Allianzblaus (Galaxie, Missionswahl, Nachbesprechung, Abspann).

  **Nacharbeit Paket 5b** (ui/app-Struktur, OO-001/002/005/006/008/009/010; Sim-Verhalten unberührt, Golden Traces grün, bildgleich: alle 11 Szenen und 30 Zusatzbilder – Spiel Mission 1/4/6 mit `select:tank`, `place:power` gültig/ungültig, Bau-Tooltip Gebäude/Einheit, Pausenmenü, Pause (P), Nachbesprechung Sieg/Niederlage, Landung, Briefing, Galaxie, Abspann u. a. – pixelgleich zu `git archive HEAD` mit gleichem ShotDirector, 0 abweichende Pixel; Soak `--long` grün; 279 Tests):
  *Befehle/Klick (OO-001)*: `UiCommands` (seit Paket 7: `Commands` in `scripts/data`, auch für die Sim-KI) ist die einzige Fabrik der Befehls-Dictionaries (`move/attack_move/attack/harvest/enter/stop/deploy/build/cancel/place/sell/set_repair`, gleiche Schlüssel und Reihenfolge wie `CommandHandler`/CONTRACT_GODOT.md, `test_game_parts`
  prüft die Formen und dass die Sim sie annimmt); `OrderResolver`, Modi, `GameController` und `ShotDirector` benutzen sie. Die Klicklogik der Bau-Icons liegt im `GameController.click_build_option(option, button) -> BuildClick` (inkl. Platzierungs-Gültigkeit);
  `BuildColumn` ist nur noch Zustand/Treffer. Die Felder des Controllers (`world/player/camera/selection/sounds/announcer/input`) sind privat; `Sidebar(controller, camera, selection, ports)`.
  *Modell (OO-002)*: `GameScreenModel(ports, session)` (die Sitzung erzeugt nur `GameScene`; `settings.difficulty` einmalig dort) ist nur noch Aufbau, Eingabebindung, Pause/Menü und Zeitablauf. Ausgelagert: `MissionEndTracker` (Stand, Zeit, Verlustgrund, Bewertung,
  Fortschritt, Navigation zur Nachbesprechung; Signal `ended`), `GameEventRouter` (Weltansicht → Klang → Log/Alarm/Ansage; Signale `alert_raised`, `arrival_noted`, `loss_reported`), `HudState` (schmale Daten für `HudView`, `GameScreenModel.hud_state()`); `PauseMenu(painter, sounds, settings, world)`.
  *Audio-Ports/Services (OO-005)*: `Announcer` (`announce`, `play_effect`; Adapter `ServiceAnnouncer`) getrennt von `MissionAudioPort` (nur Lebenszyklus `begin_mission/on_event/update/end_mission` und Signal `line_spoken`); ModeContext, Controller, Landung, Router bekommen nur den `Announcer`.
  `Services.ports: ServicePorts` statt Vererbung, `take_ports_from` entfernt; `StartGate` (`is_waiting/release`) statt des beschreibbaren `start_gate`-Bools.
  *Szenen (OO-006)*: `MenuScene.on_event` kennt ein modales Fenster (`_modal_group()`, `_is_modal_open()`, `_handle_modal(ev)`; die Modalgruppe wird mit der Szene vorgerückt), `TitleScene` nutzt das Template (Rückfrage „Neue Kampagne“ und „Taste drücken“-Sperre); `LandingScene extends UiScene` mit eigenem Sternenfeld und Ebenen;
  `SceneFactory.REGISTRY` hält `SceneEntry(scene_class, Params.NONE/MISSION/BACK)`, `SceneFactory.params_from_args` (und `App.scene_params`) leitet die Startparameter daraus ab.
  *Namen/Tooltip (OO-008)*: `BuildOption.description` und `.power` (Sim liest sie aus der Definition, kein Hash-Einfluss), `BuildTooltip.for_option(option, anchor_y)` (ui/game, enthält `blocked_text`), `Names.of(type)` (scripts/data) für Anzeigenamen in HUD und Tooltip.
  *Modi/Ereignisse (OO-009)*: `StructureToolMode` ist die Basis von `SellMode`/`RepairMode`; `ContextOrder.execute(ctx)` gibt Befehle samt Quittung aus (Normal- und Angriffsbewegungsmodus); `SimEvent` (scripts/data: `type`, `owner(key)` mit `NO_OWNER = -99`, `is_owned_by`, `pos()`, `number`, `text`) ersetzt die doppelte Besitzer-/Positionslesart in `SoundDirector` und Router.
  *Eingabe (OO-010)*: `InputState` hat nur lesende Eigenschaften (Zuweisung ist ein Parserfehler), geschrieben wird über `move_to/set_shift/leave_window/set_button/set_action_held/clear_held`; die Pause ist ein weiterer Sperrbesitzer des `InputMapper` (`BLOCK_PAUSE` mit `BlockScope.GAME`: nur die Spielsteuerung ruht,
  Szenentasten wirken weiter, damit P die Pause beenden kann; `BlockScope.ALL` für Überblendung/Missionsende), `paused` entfällt. `ShotDirector` kennt zusätzlich die Schritte `place:<item>`, `pointer:<x>:<y>`, `pause`, `halt`.

  **Nacharbeit Paket 7** (Warnungen und einfache Vorschläge der 3. Review-Runde; Sim-Regeln, Hashes, Golden Traces unberührt, Soak `--long` grün, bildgleich: alle 11 Szenen und 30 Zusatzbilder pixelgleich zu `git archive HEAD`; 286 Tests):
  *Architekturtest*: `SIM_HUB_USERS` (Positivliste für `SimWorld`), Matrix `systems` ► `map`, `path`; Reinheit gilt für `sim` **und** `data`; `Sim` in `SIM_CONTROL_TYPES` (gfx/audio und ui/app außer `GameSession` kennen es nicht);
  `_strip_source` (zeichenweise über Zeilen, auch `"""`-Texte), `_token_regex(token)` (Punkt/Klammer escaped, Wortgrenze) mit Gegenproben (`OS.get_ticks_msec()`/`print(` erkannt, Kommentar/Zeichenkette nicht, `preload(` ≠ `load(`);
  Scan-Tests zählen ihre Dateien; Export-Test prüft alle Presets; `Protocol.Command` nur in `Commands`/`Protocol`/`CommandHandler`; ein einziger Aufruf des UI-Befehlswegs.
  *Befehlsfabrik (OO-014)*: `Commands` (scripts/data, ersetzt `UiCommands`) wird von UI, ShotDirector, Sim-KI (`AIController`, `ArmyCommander`, `BasePlanner`, `ProductionPlanner`: alle 14 Literale) und `CommandHandler._attack` benutzt; Schlüssel und Reihenfolge unverändert,
  `ids` sind `Array[int]`. Koordinaten bleiben `x, y` als `float`: ein `Vector2` (float32) würde die Doppel-Genauigkeit der KI-Ziele kürzen und die Traces ändern (API-022 deshalb nicht umgesetzt).
  *Namen/APIs*: `PlanetOptions.for_mission(id)` (einzige Stelle mit `* 13`), `PlanetSprite.BIOME_SEEDS` vs. `PlanetOptions.USE_BIOME_SEED`, `place_at(…, angle)`; `VoiceAnnouncer.is_spoken_or_queued`; `InputMapper.is_fully_blocked()` (nur `BlockScope.ALL`);
  `AudioManifest.load_default` meldet einmal `push_error("Audio-Manifest nicht lesbar: <Pfade>")` (`load_error`); `SpriteAtlas.load_atlas` ohne `assert`: `push_error` und leerer Atlas (`loaded == false`, nur Platzhalter);
  `GameController.toggle_sell()/toggle_repair()`; `ServiceDirectorSink(…, music_player, …)`; `MusicPlayer.TRACK_DEFAULT_INTENSITY`; `GameScreenModel.paused`/`PauseMenu.is_open` nur lesbar; `note_alert`/`Sidebar.ping` nehmen `Vector2`;
  Parameter `message`/`time`, `TextStyle._SCALE_KEY_BASE` privat, Busnamen aus `AudioService.BUS_*`; `run_tests.gd` endet ohne gefundene Tests mit Exitcode 1; `LandingScene` meldet ein unbekanntes Biom.
  *Struktur*: `GameSession.world` privat, Leser über `GameSession.view`; `ModeContext` mit Pflichtparametern und `issue_command`; `SceneFactory.create` liefert für das Spiel ohne Geländedateien `null` (alte Szene bleibt); `Sim.category_of` entfernt;
  `UnitVisuals` ohne `flying` (WorldView nutzt `u.is_air`); `DrawLayerNode.attach(parent, painter, z)` statt fünf Kopien; `WarnOnce` (scripts/data) statt sechs Kopien „einmal je Schlüssel melden“.

  **Nacharbeit Paket 8** (Rest der 3. Review-Runde, hash-neutral: Sim-Regeln, Golden Traces und Soak `--long` unverändert grün; bildgleich: alle 11 Szenen und 30 Zusatzbilder pixelgleich zu `git archive HEAD`, `tools/check_planets.sh` 7/7; 293 Tests):
  *OO-016*: `MissionState.objectives` ist `Array[MissionObjective]` (`text`, `done`), `.progress` ein `MissionProgress` (`harvested`, `goal`, `fraction()`) oder `null` ohne Erntenziel; `MissionState.open_objective()` (erstes unerfülltes Ziel oder `null`)
  ersetzt die Schleifen in `HudView`; Leser: `HudView`, `PauseMenu`, `GameEventRouter`, `MissionSetup`, `MissionSystem` (gleiche Zeilen, nur Datenform). `MissionInfo` (scripts/data: `id`, `planet`, `title`, `biome`, `biome_name`, `galaxy_pos`, `map_size`, `briefing`,
  `objective_texts`, `has_survive_objective`, `enemy_names`, und die rohe Definition als `def` für `Sim.create_world`) baut `MissionInfo.build_all()` einmal in `Services` (`missions: Array[MissionInfo]`, `mission(id)` meldet unbekannte Ids und liefert die erste Mission,
  `find_mission(id)` liefert `null` ohne Meldung); alle Szenen, `GameSession` (`GameSession.new(MissionInfo, …)`), `GameScreenModel.mission` und `MissionEndTracker` lesen Felder statt Dictionary-Schlüssel. `MissionDefs` bleibt unverändert.
  *OO-017*: `DebriefParams.stats` ist ein `PlayerStats` (Momentaufnahme `PlayerStats.snapshot()` im `MissionEndTracker`), `MissionRating.rate_mission(stats: PlayerStats, won)`; `PlayerStats.to_dict()`/`KEYS`/`DebriefParams.STAT_KEYS` entfernt (kein Test, kein JS-Vergleich brauchte sie);
  `DebriefScene` liest Felder. *OO-021*: die Sichtbarkeitsregel liegt im `FogSystem` (`can_see`, `is_marked_on_radar`, `is_visible_at`, `is_explored_at`); `SimView` und `SimWorld.is_visible/is_explored` reichen nur durch, `SimWorld._fog_at` entfällt
  (die Ebenen halten nur 0/1, daher `!= 0` überall gleich).
  *S3*: `scripts/gfx/kit` und `scripts/gfx/world` (siehe Schichten; `git mv` samt `.uid`, Shader nach `kit/shaders` (Planet) bzw. `world/shaders` (Nebel, Flüssigkeit), `tools/golden/gen_palette.mjs` schreibt nach `gfx/kit/palette.gd`). Kein Zyklus kit ↔ world:
  `kit` nennt nie eine `world`-Klasse (`SpriteBank` blieb ein reiner Atlas-Zugriff in `kit`, `DecalLayer`/`EffectsSystem` liegen in `world`).
  *API-021/-022/-024 (nur Triviales)*: `UiPainter.draw_selection_brackets(canvas, Rect2, color)` (vorher `draw_brackets` mit vier Zahlen), `Frames.draw_corner_marks(canvas, Rect2, color, length)` (vorher `draw_corner_brackets`, andere Zeichnung: ohne Schatten, gerundet),
  `Frames.draw_outline(canvas, Rect2, color)` (vorher `BuildColumnView.outline`). `Commands`-Koordinaten bleiben `x, y` als `float` (Hash); `GfxPalette.team_color_of` (generiert) und `MusicPlayer._step_track(t, …)` unverändert.

  **Nacharbeit Paket 3b** (ui/gfx/app, bildgleich: alle 11 Szenen, 13 Zusatzbilder und 5 Spiel-/Nachbesprechungsbilder (Mission 1/4/6 mit `select:tank`) pixelgleich zu vorher, 0 abweichende Pixel; 234 Tests):
  *Eingabe*: `UiInputEvent` (ui/ports; `Kind` POINTER_DOWN/UP/MOVE, KEY, HOTKEY …, `ButtonId`, `key` = Godot-Tastencode für feste Menünavigation, `action`/`index` für Spiel-Hotkeys,
  `text`, Modifikatoren) ersetzt die `InputMapper.make_event`-Dictionaries überall (GameController, Sidebar, PauseMenu, WidgetGroup, UiScene, Szenen, Widgets). Spiel-Hotkeys sind
  `InputMap`-Aktionen (`UiActions`, `StringName`-Konstanten, Kontrollgruppen als `GROUP` + `index`; in `project.godot` definiert und damit umbelegbar) statt JS-Tastencodes.
  `InputMapper`: `bind_game(receiver, pre_handler)`/`bind_menu(handler)`/`unbind()` setzen Ziel und Zustand atomar, `set_blocked(owner, on)` mit Besitzer (`BLOCK_TRANSITION` gehört dem `SceneManager`,
  `BLOCK_MISSION_END` dem `GameScreenModel`; `_rebind` räumt alles außer der Überblendungssperre), `SceneKey` (Enum) für Szenenkürzel, `action_for`; `ClickTracker` (Doppelklick) und
  `TouchGestures` (optional, Wischen/Zweifinger) sind ausgelagert; `InputState` hält gehaltene Aktionen, Umschalttaste und `PointerType`.
  *Modi*: `InteractionMode` mit virtuellen `is_default()/on_cancel()/allows_drag_select()` und `Kind`-Enum statt `mode_name`-Vergleichen; Moduswechsel laufen als Signale des `ModeContext`
  (`return_to_normal()`); `CameraScroller` (Tasten, Rand mit `Vector2i`-Richtung → Zeigerart) ist aus dem `GameController` herausgelöst; Hotkey-Tabelle `Dictionary[StringName, Callable]`.
  *Strukturen*: `ViewOptions` (WorldView), `PlacementPreview` (Platzierungsvorschau, `OverlayRenderer.draw_placement`), `GridColumnRect` (`Layout.grid_column`), `WidgetVisualState`
  (Hover/Druck/Fokus/Zeit statt Zustands-Dictionary), `SidebarTooltip`/`RadarPing`.
  *Parameterlisten*: `GameController(view_camera, sel, ports: GameScreenPorts, issue_command)`, `Sidebar(game_controller, ports)`, `PauseMenu(ports, world)` meldet über Signale
  (`resume_requested`, `restart_requested`, `abandon_requested`) statt Callables; `ServicePorts` ist die gemeinsame Basis von `Services` und `GameScreenPorts` (`Services.create(ports, …)`);
  `UiPainter.panel/button/bar/vbar/caption` nehmen `Rect2`/`Vector2`.
  *Typlücken*: `select(Array[Entity])`, `Services.missions` (seit Paket 8 `Array[MissionInfo]`), `wrap_text` ↔ `MessageLog` mit `PackedStringArray`, `_down_at` → `bool` + `Vector2`, `ending_status` nutzt `Protocol.MissionStatus.RUNNING`.
  Neue/erweiterte Tests: `test_ui_interaction` (Modus-Virtuale, Kamera-Scroller, Vorschau/Ansichtsoptionen, Tooltip/Ping, Widget-Zustand, Pausenmenü-Signale), `test_input_mapper`, `test_game_controller`, `test_playthrough`.

## Offene Punkte

Aus dem Abschluss-Review (bewusst nicht im Port erledigt; keine davon ändert Regeln oder Golden Traces):
- **Services/Ports**: `Services` hält die Ports als eigenes Objekt (`services.ports`, Komposition seit 5b) plus Zeichenmittel und Schalter (`start_gate`, `storage_persistent`); es bleibt eine Sammeltasche der Szenen (nur ohne Datei-E/A im Konstruktor).
  `GameScreenPorts` ist ein eigener Parameterträger des Spielbildschirms (`GameScreenPorts.from_services`), kein `ServicePorts`-Erbe mehr; er enthält fast alle Ports, weil das Modell sie alle braucht.
  `GameScreenModel.shutdown()` stoppt die Musik bewusst nicht (der Titel würde bei Neustart/Nachbesprechung neu beginnen; die nächste Szene wählt ihre Musik selbst).
- **Szenenparameter** laufen als Dictionary durch `SceneNavigator` (typisierte Klassen nur zum Bauen/Lesen), `storage_persistent` ist ein Schnappschuss beim Start.
- **`SimView`/`SimulationApi`**: die Getter liefern weiter LEBENDE Objekte (nur per Konvention schreibgeschützt; Kopien/Snapshots wären ein Tempoverlust).
- **Typisierung (Rest nach Paket 4)**: `UnitVisuals` (`drawer`, `box` …) bleibt ein Dictionary (reine Datentabelle, Hotpath); `SpriteBank.vehicle/building` behalten ihre Positionsparameter
  (viele Aufrufer in gfx, kein gemeinsamer Parameterträger ohne Allokation pro Sprite), ebenso `EffectsSystem.smoke(x, y, r, life, tone, rise)` (vier Abstimmwerte mit Standard, ein `SmokeSpec` würde je Aufruf allokieren und die 2–6-Argument-Aufrufer nicht lesbarer machen); `SidebarView` hat noch fünf Konstruktorparameter (Zeichner, Atlas, Cursor, Sidebar, Minimap – alle verschieden und nötig);
  Musik-Schlüssel (`"menu"`, `"victory"` …) sind Literale (der `MusicPlayer` meldet unbekannte jetzt einmal je Schlüssel).
- **Aufteilung**: `GameController` bleibt der Verteiler für Zeigerereignisse, Hotkeys und Befehle (Modi, Kamera und Hotkey-Tabelle sind ausgelagert); `InputMapper` übersetzt weiter Tastatur, Maus und Touch
  in einer Klasse (Doppelklick und Gesten sind getrennt).

**2. Review-Runde (nach 3b)**: 0 kritisch in allen drei Berichten. Behoben: Architekturtest liest Code zeichenweise (`#` in Zeichenketten, Anführungszeichen in Kommentaren), `SimulationApi` ist in ui/app nur in `GameSession` (und app/dev) erlaubt,
`GameScreenModel.world` ist `SimView`, `ModeContext` bekommt alles im Konstruktor, `WorldView.create` meldet fehlende Geländedateien per `push_error` + `null` (kein `assert`), `CampaignProgress.is_unlocked` ist für unbekannte Ids `false`, Literal im `SoundDirector`, Volumes-Kommentar.
Bewusst offen (jeweils eigener Umbau, ohne Regeländerung möglich):
- *Clean Architecture*: `GameScreenPorts.painter` ist weiter der konkrete `UiPainter` (Pausenmenü zeichnet damit); `HudView`/`SidebarView` bekommen `UiPainter` direkt und messen über `painter.font` (Zeichnen und Messen liegen dort in denselben Zeilen);
  die Wurzelklasse `SimWorld` ist als Aggregatwurzel von `SIM_PACKAGES` ausgenommen (Rückkante systems/ai/commands/setup ► `SimWorld`, jetzt per Positivliste `SIM_HUB_USERS` auf diese vier begrenzt; `SimWorld` ► Systeme bleibt ein Hub-Zyklus; echt auflösen würde Schnittstellen für alle Systeme erfordern).
- *OO*: (Paket 5b erledigt: OO-001, -002, -005, -006, -008, -009, -010; Paket 7: OO-013, -014, -015, -018, -020.) Offen bleibt: `EventEffects` (gfx) liest Ereignis-Dictionaries weiter direkt (je Schuss und Ereignis, Hotpath; er braucht die Schlüssel ohnehin und kennt die Konvention „Besitzer fehlt“ nicht);
  `SimEvent` nutzen `SoundDirector` und `GameEventRouter`.
- *API*: `x, y` neben `Vector2` an einigen Stellen (`note_alert`/`Sidebar.ping` seit Paket 7 mit `Vector2`; `Commands` bewusst `x, y` als Doppelwert); `color_named` wird mit 131 Literalen aufgerufen (Konstanten statt Namen wären ein eigener Umbau, ein unbekannter Name ist aber jetzt ein einmaliger `push_error` mit Magenta);
  `AudioService.new()` ohne `create()` bleibt möglich (baut dann in `_ready()` auf; `apply_settings`/`set_volumes`/`play` davor melden `push_error`).

**3. Review-Runde, Rest nach Paket 8** (bewusst offen, jeweils ohne Regeländerung möglich; erledigt in Paket 8: OO-016, OO-017, OO-021, S3, API-021):
- *API-022*: `Commands`-Koordinaten bleiben `x, y` (Vector2 = float32, siehe Paket 7). Szenenparameter laufen weiter als Dictionary durch `SceneNavigator` (`DebriefParams` trägt nun aber ein `PlayerStats`-Objekt statt Zahlenschlüssel).
- *API-024* nur teilweise: neue `push_error`-Meldungen für Audio-Manifest und Landungs-Himmel; `GfxPalette.team_color_of` (generierte Datei) fällt weiter still auf Blau zurück. `MusicPlayer._step_track(t, …)` heißt noch `t` (Spurobjekt, nicht Zeit).

Betrieb:
- Ungetestet: echtes Fenster mit Maus/Touch/Fokus (nur über InputEvents simuliert), echte Sprachausgabe (keine deutsche Stimme headless), `AudioStreamSynchronized`/`HardLimiter` im Web-Build.
  Unter xvfb ohne Sprachdienst meldet Godot beim Landungsansager `tts_linux.cpp: "synth" is null` (`smoke.sh` filtert das). Beim Beenden melden OpenGL-Läufe Textur-Lecks (statische Caches), harmlos.
- Ein `SCRIPT ERROR` in einer Testfunktion bricht nur diese Funktion ab und zählt nicht als Fehlschlag: Testlog immer auf „SCRIPT ERROR“ prüfen.
- Credit-Zähler und Meldungsprotokoll zeigen im Screenshot-Modus andere Zwischenzustände als der Live-JS-Lauf (Rollzähler/Alterung hängen an Echtzeit).
- Spiel-/Balance-Punkte des JS-Originals (siehe `../stellar-dominion-js/CLAUDE.md`) sind unverändert offen; erst danach dürfen die Golden Traces neu erzeugt werden.
