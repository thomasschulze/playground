# STELLAR DOMINION – Hinweise für Claude

Echtzeit-Strategiespiel im Browser im Stil von **Dune 2 / Command & Conquer 1**, Sci-Fi-Thema.
Kampagne über 8 Planeten: Pro Mission landet ein Landungsschiff mit Truppen und einer
Mobilen Basis (MBF), danach Basisbau, Kristallernte, Produktion und Eroberung gegen eine KI.
Oberfläche komplett **deutsch**, Steuerung bewusst einfach (C&C-1-Schema).

- Spielbar als Artefakt: https://claude.ai/artifact/XLMKgnvwuqDHtae7ab3PvM (v1.3 = Stand dieses Ordners)
- Auslieferung: eine einzige, eigenständige Datei `dist/index.html` (keine externen Requests)
- Dieser Ordner liegt im Repo `thomasschulze/playground`; daneben liegt in `rostfall/` ein **anderes** Projekt (ROSTFALL) – nicht anfassen.

## Befehle

```bash
npm install
npm run build                        # esbuild → dist/index.html (minifiziert, IIFE, inline)
npm test                             # node --test "test/**/*.test.js" (Sim, Audio, UI-Logik, Soak)
npm run lint                         # eslint (no-undef fängt fehlende Imports)
node tools/e2e/play.mjs [--quick]    # Playwright-Durchlauf: Menüs → Mission → Bauen → Hotkeys → alle 8 Missionen
node tools/sim-run.mjs all 20 normal --verbose   # Missionen headless, KI spielt auch Spieler 0
node tools/gfx-preview/shoot.cjs <scene.js|terrain.js|sheet_units.js|uikit.js> <out.png>   # Grafik-Vorschau
node tools/audio-preview/verify.mjs  # Audio-Pegel/Fehlerprüfung in headless Chromium
```

Playwright in ESM-Skripten über `createRequire(import.meta.url)('playwright')` laden (global installiert).
Vor jedem Commit: `npm test`, `npm run lint`, `npm run build`, `node tools/e2e/play.mjs` – alles muss grün sein,
der e2e-Lauf scheitert bei jedem Konsolen-/Seitenfehler. Screenshots landen in `tools/e2e/out/` (gitignored).

## Architektur (verbindlich: `src/data/CONTRACT.md`)

```
app ──► ui ──► gfx ──► data
 │       │             ▲
 │       └──► sim ─────┘   (ui/app erreichen sim NUR über sim/index.js → SimulationApi)
 └──► audio ──► data       (gfx/audio lesen nur das Read-Model, importieren nie sim)
```

| Schicht | Inhalt | Regeln |
|---|---|---|
| `src/data` | Konstanten, Einheiten, Gebäude, Waffen, Gelände, Biome, Fraktionen, Missionen, `protocol.js` (EVENT/COMMAND/CATEGORY/MISSION_STATUS/…; sim-interne Auftragstypen `ORDER` liegen in `sim/systems/orders.js`), `readModel.js` (JSDoc-Typen) | keine Logik, kein DOM |
| `src/sim` | deterministische Simulation: Kartengenerator, A*, Bewegung mit Tile-Reservierung, Kampf, Ernte, Produktion, Energie, Nebel, Bestien, Landungsschiff, KI, Missionsregeln | **kein DOM, kein `Math.random`, kein `Date`**; seeded RNG; läuft in Node |
| `src/gfx` | prozedurale Pixelgrafik: Terrain (pro Pixel, Relief, Dithering), Voxel-Fahrzeuge (16 Richtungen), Infanterie-Trupps, Gebäude, Effekte, Nebel, Minimap, Icons, Planeten, Pixel-Font, UI-Kit | liest Sim-Felder defensiv, mutiert nie |
| `src/audio` | Web Audio: synthetisierte SFX, generative Musik pro Biom, deutscher Ansager (speechSynthesis + Chirp-Fallback), Event-Director | importiert sich in Node ohne Fehler |
| `src/ui` | Szenen (Titel, Galaxie, Briefing, Landung, Spiel, Debrief, Ende, Optionen/Hilfe/Credits), HUD/Sidebar, Eingabe, Kamera, Modi | Spielregeln nicht duplizieren – Sim fragen (`canAttack`, `canEnter`, `canQueue`, …) |
| `src/app` | Composition Root, Spielschleife (fester 60-Hz-Takt), Display-Skalierung, Szenenwechsel, Settings/Fortschritt (localStorage mit Fallback), Missionscodes, Debug-Hook `window.__sd` | |

Konventionen:
- Sim-Koordinaten in **Tile-Einheiten** (float, Tile-Mitte = tx+0.5); Rendering × `TILE` (24 px).
- Winkel in Radiant, 0 = Osten, +π/2 = Süden. Höhe z wird `z * ALTITUDE_DRAW_FACTOR` Tiles höher gezeichnet (`gfx/core/projection.js altitudePx`).
- Interne Auflösung 640×360; Sidebar rechts 144 px, Spielfeld 496×360.
- Befehle/Ereignisse immer über die Konstanten aus `data/protocol.js`, nie als String-Literale. Ereignisnamen in Vergangenheitsform; Einheiten-/Gebäudetyp im Feld `entityType`, Spieler im Feld `owner`, baubare Typen heißen `item`.
- Fähigkeiten über Daten-Flags (`special`, `scripted`, `untargetable`, `hq`, `dock`, `walkable`, …), nicht über `type === '...'`.
- Neue Sim-API immer in `SimulationApi.js` **und** `CONTRACT.md` eintragen.
- Commits: Attribution-Zeilen laut Session-Vorgabe; keine Modellbezeichner in Code/Commits.

## Spielinhalt

**Missionen** (`src/data/missions.js`):

| # | Planet | Titel | Biom | Karte | Ziel |
|---|---|---|---|---|---|
| 1 | Korrath | Landung auf Korrath | Wüste | 44² | Kael-Außenposten vernichten (Tutorial-Hinweise) |
| 2 | Glacion | Eisige Stille | Eis | 56² | Vorg-Basis zerstören |
| 3 | Verdantis | Grüne Hölle | Dschungel | 60² | 15.000 Credits ernten |
| 4 | Selen IV | Staub der Ewigkeit | Mond | 60² | Vorg-Präsenz auslöschen |
| 5 | Pyros | Feuerprobe | Vulkan | 64² | Vorg-Forschungszentrum zerstören |
| 6 | Xenoth | Zwei Fronten | Giftwelt | 64² | zwei Gegnerfraktionen besiegen |
| 7 | Thule Prime | Die Belagerung | Eis | 60² | 12 Minuten mit vorgebauter Basis halten |
| 8 | Vorg Prime | Herz des Imperiums | Aschewelt | 72² | Kommandozitadelle zerstören |

**Einheiten:** Infanterietrupp, Raketentrupp, Techniker (erobert Gebäude <50 % HP), Späher-Buggy, Kampfpanzer,
Raketenwerfer (Artillerie), Titan-Panzer, Erntefahrzeug, Mobile Basis, Libelle (Flieger); nicht baubar: Tiefenwurm (Bestie), Landungsschiff.
**Gebäude:** Bauhof, Fusionskraftwerk, Raffinerie (+Ernter), Kaserne, Fahrzeugwerk, Radarstation, Kristallsilo,
Geschützturm, Raketenturm, Panzermauer, Forschungszentrum, Flugfeld, Reparaturplattform; Missionsgebäude Kommandozitadelle.
**Fraktionen:** Terranische Allianz (Spieler, blau), Vorg-Imperium (rot), Kael-Plünderer (orange), Xyr-Kollektiv (lila).
**Wirtschaft:** Xenit-Kristalle → Raffinerie → Credits, Lagerlimit durch Raffinerie/Silo/Bauhof; Energiedefizit verlangsamt Produktion und schaltet Radar ab; Verkaufen = 50 %.

**Steuerung (C&C 1):** Linksklick kontextabhängig (wählen/bewegen/angreifen/ernten/betreten/erobern; ausgewählte MBF erneut klicken = entfalten),
Rahmen ziehen, Doppelklick = alle eines Typs, Rechtsklick = abwählen/abbrechen. Tasten: Pfeile scrollen, Strg/Shift+1–9 Gruppe speichern, 1–9 wählen,
S Stopp, A Angriffsbewegung, D entfalten, H/Pos1 Basis, Leertaste letzter Alarm, +/- Tempo, P Pause, Esc Menü. Touch: Tippen, Zwei-Finger-Scrollen, Lange drücken.
Referenz im Code: `src/ui/common/helpContent.js`.

## Stand

- Architektur-Review (arxitect) nach 3 Iterationen von allen drei Reviewern **freigegeben** (Objektdesign, Clean Architecture, API-Design: je 0 kritisch, höchstens 1 Warnung). OO-021 (Reparaturplattform-Regel doppelt) danach behoben.
- 77 Node-Tests grün (u. a. 15-Minuten-Soak KI gegen KI auf allen 8 Missionen, Sim-Schritt im Mittel < 0,1 ms), eslint sauber, e2e ohne Fehler.

## Offene Punkte

**Spiel / Balance**
- Kein Durchspielen bis zum Sieg durch einen Menschen getestet; e2e prüft nur Start und erste Gefechte jeder Mission.
- Balance nur gegen KI-Stellvertreter getestet: auf „Normal“ gewinnt sie 1, 3, 4, 6, 7 und verliert 2, 5, 8 – vermutlich zu schwer, mit echten Spielern nachjustieren.
- Klang nie von einem Menschen gehört (nur Pegel/Längen/Fehlerfreiheit geprüft) – SFX, Musik und Ansager probehören.
- Ansager braucht eine installierte deutsche Systemstimme, sonst Roboter-Chirp (Untertitel erscheinen immer).
- Landesequenz: Geschwindigkeitsstreifen wirken eher wie Regen.
- WASD scrollt nicht (S/A sind Stopp/Angriffsbewegung); Strg+Ziffer kann vom Browser abgefangen werden (Shift+Ziffer geht).
- Produktion kann nicht pausiert werden – Rechtsklick bricht ab.
- Keine Infanterie-Überrollung durch Panzer; Splash trifft nie eigene Einheiten.
- Bestien jagen erst nach 150–260 s und nie innerhalb 7 Tiles um Startzonen (bewusst, für einen fairen Start).
- Touch-Steuerung nur minimal.

**Code (bewusst offen gelassene Review-Punkte)**
- API-014/015: Benennungen der Input-Handler (`onInput`/`input`/`handle`) und gfx-Painter (`icon()`, `planet()`, 8-Parameter-`button()`) uneinheitlich.
- API-017: `issue()` liefert nur `boolean`, keinen Ablehnungsgrund.
- OO-008: Schuss-Zustand doppelt in `Unit` und `Building` (kein `WeaponMount`).
- OO-012: keine gemeinsame `MenuScene`-Basisklasse für die Menüszenen.
- OO-003: drei Tile-Mitte-Berechnungen in `MovementSystem` bleiben inline (Hot Loop, keine Allokation pro Tick).
- CA-012: `BasePlanner` nutzt für die Gebäude-Warteschlange noch `world.production.queueOf`.
- CA-014: Read-Model-Objekte sind live und nur per Konvention schreibgeschützt.
- gfx hat keine automatisierten Tests (nur visuelle Vorschau); UI-Logik nur teilweise getestet (`OrderResolver`, `GameController`).

**Verbleibende Vorschläge aus dem Abschluss-Review (optional)**
- API-028 (Warnung): `ScreenRect` wird auch für Weltpixel-Rechtecke (`viewPixels`) benutzt – eigenes `WorldPixelRect` einführen.
- API-021 / CA-015: `MapView`/`ProjectileView`/`WorldView` in `readModel.js` fehlen; `SimulationApi#map` ist noch als `GameMap` typisiert; mehrere UI/gfx-Parameter noch `object`.
- API-029 / OO-022 / CA-017: Vokabulare noch als Strings – Warheads, `special`-Werte, Interaktionsmodi, MessageLog-Kinds, Voice-Prioritäten, Missionsziel-Typen.
- API-030: `voice.onLine` feuert nicht, wenn gar kein Sprach-Backend bereit ist (dann fehlt der Untertitel).
- API-031: UI ignoriert das Ergebnis von `issue()` und quittiert abgelehnte Befehle trotzdem.
- API-032: veralteter Export `createSoundDirector` in `audio/director.js`.
- API-033: Ereignis `deployed.id` ist der neue Bauhof, nicht die MBF – undokumentiert.
- OO-023: nach `spawnUnitNear` noch doppelte Nacharbeit (facing, `UNIT_SPAWNED`).
- OO-024: KI nutzt `'cyard'` statt `mcv.def.deploysTo`; Liste entbehrlicher Gebäude gehört nach `ai/profile.js`.
- CA-016: `GameSession` typisiert über `sim/SimulationApi.js` statt `sim/index.js`.
- CA-018: Schichtregeln nur per Hand geprüft – `test/architecture.test.js` anlegen.
