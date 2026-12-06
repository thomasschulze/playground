# ROSTFALL – Projektleitfaden für Claude

Rundenbasiertes Taktik-Roguelite im Pixel-Look, inspiriert von Stoneshard, aber einfacher und fairer.
Läuft komplett im Browser (HTML5 Canvas, reines JavaScript ohne Framework), wird zu **einer einzigen Datei** `dist/index.html` gebündelt.
Setting: Sci-Fi nach der KI-Machtübernahme (Terminator-Stil) mit schwarzem, wortgewandtem Humor.
**Alle sichtbaren Texte, Dialoge, Item- und Fertigkeitsnamen sind Deutsch** – neue Inhalte müssen das beibehalten (Ton: trocken, ironisch, Wortspiele).

> Dieses Repo (`thomasschulze/playground`) enthält mehrere unabhängige Projekte als Unterordner. `rostfall/` gehört zu diesem Spiel.
> **`stellar-dominion/` stammt aus einer anderen Session – nicht anfassen.**

> **Godot-Umstellung geplant:** Plan, Phasen und Fortschritt stehen in `docs/GODOT_MIGRATION.md`, der Auftrag für den Umsetzungs-Agenten in `docs/GODOT_AGENT_PROMPT.md`. Bis Phase 8 bleibt die JS-Version die spielbare Referenz, danach wird sie samt altem Artifact gelöscht.

## Befehle (in `rostfall/` ausführen)

```bash
npm install                  # nur esbuild als devDependency
node tools/build.mjs         # → dist/index.html (minifiziert, ~264 KB); --dev = unminifiziert
npm test                     # tools/smoke.mjs: Level-Generierung, Zufallslauf, Save/Load für alle 3 Klassen
node tools/bot.mjs [klasse] [dungeon] [maxZüge] [seed]   # headless Autoplayer, gibt Statistik aus
node tools/play.mjs script.js [w h]                     # Playwright-Skript gegen dist/index.html
node tools/shot.mjs dist/index.html out.png [w h]       # Screenshot
```

- `play.mjs`/`shot.mjs` erwarten Playwright unter `/opt/node-tools/node_modules/playwright` (Cloud-Container). Lokal ggf. Pfad anpassen.
- `play.mjs` blockiert Google-Fonts-Requests absichtlich; die Fehlermeldung dazu ist kein Bug (Fallback-Schrift greift).
- Nach **jeder** Änderung: `node tools/build.mjs && npm test`. Bei Rendering-/UI-Änderungen zusätzlich Screenshot via `play.mjs` prüfen.
- `tools/dbg.mjs`, `dbg2.mjs`, `qtest.mjs` sind Wegwerf-Debugskripte (Quest-/Explore-Probleme); `artviewer.*` zeigt Sprite-Sheets.
- `dist/index.html` ist eingecheckt (damit das Spiel direkt ohne Build spielbar ist) – nach Quellcode-Änderungen immer neu bauen und mit committen.

## Spielüberblick

- **Klassen** (`src/data/classes.js`): Brecher (Nahkampf), Späher (Fernkampf), Hacker (Techno-Magier). Je 6 Fertigkeiten, freigeschaltet über Level 1–10.
- **Dungeons** (`src/data/dungeons.js`): Die Ruinen (3 Ebenen, Höhle, Boss Abrissmeister 9000) → Fabrik 7 (3 Ebenen, Räume, Boss Werkmeister Gerd) → Der Kern (2 Ebenen, Boss **MAMA** = Spielende/Sieg). Dazu die Hubstadt „Lager“ mit NPCs.
- **NPCs** (`src/data/quests.js`): Brandt (Quests), Dr. Lötzinn (Schmied), Doc Kleber (Heiler), Schrott-Schorsch (Händler), Wirt Heinz (Gasthaus/Rast), Toastbot (Nebenquest). 6 Quests, Hauptkette Erstkontakt → Abrissmeister → Werkmeister → MAMA.
- **Gegner** (`src/data/enemies.js`): 12 Normaltypen + 3 Bosse + beschworene Minidrohne; KI-Typen melee/ranged/charger/caster/swarm/boss; Spawn-Pools pro Biom in `SPAWN_POOLS`.
- **Fairness-Designregeln** (nicht aufweichen!):
  - Gegnerangriffe sind **angekündigt** (`actor.pending`, Gefahrenfelder werden markiert), bevor sie treffen.
  - Trefferchance ist im Tooltip sichtbar.
  - Kostenloser Respawn im Lager; 3 Schwierigkeiten (`entspannt`/`normal`/`hart`, Gegnerschaden/EP/Goldverlust in `src/data/difficulties.js`).
  - Auto-Erkunden (X), Reisen per Mausklick, Warten (Leertaste).
- **Zugsystem:** Energie/Speed-Ticks (Gegner `speed` 75–135, Spieler 100). Abklingzeiten (`cd`) für Fertigkeiten in Zügen.
- **Persistenz:** `localStorage` (Key `rostfall.save.v3`, Optionen `rostfall.options`) mit In-Memory-Fallback (Artifact-Sandbox!) + Export-/Import-Code. Wenn das Save-Format sich ändert: Key-Version erhöhen.
- **Steuerung:** Maus (Reisen/Angreifen) oder WASD, 1–6 Fertigkeiten, F Interagieren, X Auto-Erkunden, Leertaste Warten, I/K/J Inventar/Charakter/Quests, Esc Menü.

## Architektur

Reine ES-Module, Spiellogik **ohne DOM** und über einen EventBus von Darstellung/Audio/UI entkoppelt. Abhängigkeitsrichtung: `core` ← `data` ← `world` ← `game` ← `render`/`audio`/`ui` ← `main.js`.

| Ordner | Inhalt |
|---|---|
| `src/core` | Konstanten (`TILE=32`, `SIGHT=9`), RNG (seedbar), Noise (`vnoise`, `fbm`), Grid/Pfadfindung/FOV, **EventBus** (Event-Katalog als Kommentar in `events.js`) |
| `src/data` | Reine Datentabellen: Klassen, Skills, Status, Gegner, Items, Tiles, Dungeons, Quests/NPCs, Schwierigkeiten |
| `src/world` | `Level`, Entitäten (`Actor`/`Player`/`makeEnemy`/`makeNpc`), Generatoren `gen/` (cave, rooms, town, populate) |
| `src/game` | `Game` (Fassade/Zugsteuerung), `ai.js`, `combat.js`, `skillbook.js` (Fertigkeitsausführung), `status.js`, `loot.js`, `quests.js`, `navigator.js` (Pfad/Reise/Auto-Explore), `services.js` (Handel/Schmied/Heiler/Rast), `saveload.js`, `stats.js` |
| `src/render` | `renderer.js` (Canvas), `lighting.js`, `particles.js`, `pixel.js` (PixelBuffer/Mask/Ramp-Helfer), `art/` prozedurale Pixel-Art: `tiles.js`, `actors.js`, `props.js`, `icons.js` |
| `src/audio` | `audio.js`: WebAudio-Synthese für SFX und generative Musik je Biom (keine Audiodateien) |
| `src/ui` | DOM-HUD (`hud`, `minimap`), Fenster (`panels`, `dialogs`), `screens` (Titel/Menü/Game-Over/Sieg), `input`, `store`, `dom` (Modal/Tooltip), `style.css` |
| `src/main.js` | Kompositionswurzel; baut `ctx = {game, services, audio, store, renderer, tip, modal, hud, ui, dialogs, screens, input}` |
| `tools/` | Build (`build.mjs` + `template.html`), Tests, Bot, Screenshot-/Playwright-Helfer |

Es gibt **keine Assets**: Grafik wird zur Laufzeit prozedural erzeugt, Sound per WebAudio synthetisiert. Das ist Absicht (Einzeldatei, Artifact-tauglich).

### Grafik-Pipeline (Schwerpunkt des Projekts – Qualitätsanspruch ≥ Stoneshard)

- **Tile-Atlas** (`art/tiles.js`): Paletten-Rampen (`makeRamp`/`shade`), `grain()` = Rauschen in wenige Tonstufen gebändert + 3×3-Mehrheitsfilter + spärliche Specks → „gemalter“ Look ohne Pixelrauschen.
- **Gebackenes Level-Canvas** (`renderer.js`): Ambient Occlusion, Bodenübergänge `blendGround()` (Priorität Asphalt/Beton < Erde < Gras, organische Maske per `vnoise`), `softVariation()` (Soft-Light-Farbvariation).
- **Akteur-Sprites** (`art/actors.js`): 32×32, Glow-Layer, automatische Kantenbeleuchtung `Sprite.rim()` (Licht von oben links), `humanDetail()` für Gesicht/Kleidung/Ausrüstung, eigene Detailpässe für Endoskelett, Hund, Drohne, Ratte. Sprites sind prozedural und regelbasiert; Waffen/Ausrüstung werden an feste Körperpunkte gezeichnet.
- **Licht** (`lighting.js` + Renderer): Multiplikations-Lichtpuffer + Bloom, pro Biom Ambientfarbe (lager `#8088b0`, ruinen `#6c7ca8`), Spieler-Stirnlampe (Intensität 0,66/0,36), Sichtnebel-Maske, Regen/Blitze, Partikel.
- Bei Grafikänderungen immer per Screenshot gegenprüfen (zu dunkle Ruinen und überstrahlter Kern waren bereits Thema).

## Konventionen

- Kein Framework, keine Laufzeit-Dependencies; nur `esbuild` als Dev-Tool.
- Logik gehört in `src/game`/`src/world`/`src/data` – **kein DOM-Zugriff dort**. Kommunikation Logik → Oberfläche ausschließlich über `game.bus` (Events laut Katalog in `src/core/events.js`).
- Neue Inhalte datengetrieben ergänzen (`src/data/*`), Ausführungslogik nur wenn nötig in `skillbook.js`/`ai.js`/`status.js`.
- Tastatureingaben per `event.code` (layout-unabhängig).
- CSS-Klassen im Dialogbereich mit `.win` scopen (frühere Kollision `.quest` vs. `.ln.quest`).
- Quest-Status wird aus dem Fortschritt **abgeleitet** (`quests.status(id)`), nicht gecacht; Belohnungen gehen über `give()` (bei vollem Rucksack fallen sie vor die Füße).
- Commits: kleine, beschreibende deutsche/englische Messages; nie force-pushen (vor Push `git fetch` + `rebase`, da andere Sessions ins selbe Repo pushen).
- Publiziert wird zusätzlich als claude.ai-Artifact (nur `index.html` = `dist/index.html`): https://claude.ai/artifact/S81Q3Kk4QtkgfymrZcfm8k (Slug `cb6eeaee-5267-4c60-a8d2-b1cd66553b51`).

## Teststand

- `npm test` (Smoke) und Playwright-Durchläufe (Titel → Klassenwahl → Lager → Dungeon, HUD, Dialoge) laufen fehlerfrei.
- Bot (`tools/bot.mjs`) erreicht Ruinen Ebene 1–2; **Spätspiel, Bosskämpfe (Gerd, MAMA) und Balance ab Fabrik/Kern sind nicht automatisiert getestet.**
- Architektur-Review (arxitect): 2 Iterationen gelaufen, Clean-Architecture und OO-Design APPROVED, API-Findings (kritisch) behoben. Dritte Iteration wurde nicht durchgeführt.

## Offene Punkte / Ideen (nach Priorität)

1. **Balance & Spieltest Spätspiel:** Fabrik 7, Kern, Bosse Werkmeister Gerd und MAMA manuell durchspielen; Gegnerwerte, Loot-Raten, Heil-Item-Menge, EP-Kurve (`xpForLevel`, `MAX_LEVEL = 20`) anpassen. Bot erweitern, damit er tiefer kommt (Bossmechaniken, Treppen).
2. **Größere Sprites (~48 px statt 32 px):** Aktuell sind Figuren nur ~32 px hoch – mehr Detail erfordert größere Zeichenfläche und Neuausrichtung von Waffen/Ausrüstung in `art/actors.js` (Tile-Größe bleibt 32; Figuren würden über Kacheln hinausragen → Renderer-Sortierung/Offsets anpassen).
3. **Ruinen sind noch dunkel:** Ambient/Lichtintensität (`lighting.js`, Ambientfarbe `ruinen`) und Bodenpalette nachjustieren; Kern teilweise überstrahlt.
4. **Google-Font** wird in der Testumgebung nicht geladen (blockiert) – Darstellung mit Webfont einmal real im Browser prüfen; sonst Fallback-Schrift.
5. **Architektur-Schulden (aus dem Review):**
   - switch-basierte Fertigkeits-/KI-/Status-Logik (`skillbook.js`, `ai.js`, `status.js`) → Strategy-/Handler-Registry statt `switch`.
   - `renderer.js` (~790 Zeilen) in Teilrenderer aufteilen (Terrain-Bake, Akteure, Licht, Effekte).
   - UI nutzt `ctx` als Service-Locator → explizite Abhängigkeiten pro Komponente.
   - Inkonsistente Event-/Parameternamen vereinheitlichen (Katalog in `core/events.js` als Referenz).
   - Dritte Architect-Review-Iteration durchführen.
6. **Inhalte erweitern:** weitere Dungeon-Ebenen/Nebenquests, mehr Item-Affixe/Set-Items, Fertigkeitsbaum über Stufe 10 hinaus, weitere Gegner mit Sonderverhalten, mehr Dialoge/Barks.
7. **Qualität/Release:** Barrierefreiheit (Tastaturnavigation in Dialogen, Farbkontrast), Touch-Steuerung, Performance-Profiling auf schwachen Geräten (Lichtpuffer/Bloom, Option „reduzierte Effekte“ existiert bereits), automatisierte UI-Tests in CI.

## Bekannte Stolpersteine

- `localStorage` kann im Artifact-iframe fehlen → `Store` fällt auf Speicher + Export-Code zurück; nie direkt `localStorage` benutzen.
- Beim Ändern der Sprite-Palette/Detailpässe: Prüfen, dass die Sprites auf allen Biomen lesbar bleiben (Kontrast zum Boden, Rim-Light).
- Level-Generatoren müssen Erreichbarkeit garantieren (`freeNear`-BFS, Treppen/Spawn verbunden) – nach Änderungen an `world/gen/` unbedingt `npm test` und mehrere Seeds probieren.
- `build.mjs` ersetzt `</script` im Bundle – keine eigene Escape-Logik nötig, aber nie `String.replace` mit Bundle-Inhalt als Ersetzungsstring ohne Funktion verwenden (`$`-Muster!).
