# ROSTFALL – Projektleitfaden für Claude

Rundenbasiertes Taktik-Roguelite im Pixel-Look, inspiriert von Stoneshard, aber einfacher und fairer.
Gebaut mit **Godot 4.5.1 / GDScript** (GL Compatibility, Pixel-Look: Nearest, Pixel-Snap). Die frühere JavaScript-Version wurde in Phase 8
der Umstellung gelöscht (Git-History); die Spielregeln sind 1:1 übernommen und durch Golden-Tests gesichert.
Setting: Sci-Fi nach der KI-Machtübernahme (Terminator-Stil) mit schwarzem, wortgewandtem Humor.
**Alle sichtbaren Texte, Dialoge, Item- und Fertigkeitsnamen sind Deutsch** – neue Inhalte müssen das beibehalten (Ton: trocken, ironisch, Wortspiele).
Code-Bezeichner sind Englisch in snake_case.

> Dieses Repo (`thomasschulze/playground`) enthält mehrere unabhängige Projekte als Unterordner. `rostfall/` gehört zu diesem Spiel.
> **`chronos7/` und `stellar-dominion/` stammen aus anderen Sessions – nicht anfassen.**

## Befehle (in `rostfall/` ausführen)

```bash
godot --headless --path . --import                         # nach neuen Assets oder neuen class_name-Skripten
godot --headless --path . -s tests/run_tests.gd            # alle Tests (~2 min); Filter: ... -- test_parity
godot --headless --path . -s tools/bot.gd -- brecher ruinen 3000 42   # Autoplayer: Klasse, Dungeon, max. Züge, Seed
xvfb-run -a -s "-screen 0 1280x720x24" godot --path . --resolution 1280x720 -s tools/shot.gd -- \
    --shot=ruinen:0 --seed=777 --class=hacker --equip=weapon:axe --window=inventory --out=/tmp/shot.png   # Screenshot
python3 tools/light_stats.py a.png b.png                   # Helligkeits-/Clipping-Kennzahlen von Screenshots
tools/export_web.sh                                        # Web-Build für Artifact-Hosting → build/web_artifact/
godot --headless --path . --export-release Linux build/linux/rostfall.x86_64   # bzw. Windows → build/windows/rostfall.exe
```

- Godot 4.5.1 und die Export-Templates: Installation siehe `docs/GODOT_MIGRATION.md` §8.
- **Nach jeder Änderung die Tests laufen lassen und im Log nach `SCRIPT ERROR` suchen** – Engine-Skriptfehler stehen nur im Log, nicht im
  Testergebnis. Bei Darstellungsänderungen zusätzlich Screenshot per `tools/shot.gd` prüfen.
- Nicht zwei Testläufe gleichzeitig starten (gemeinsame `user://`-Dateien, Zeitgrenzen für Bake-/Generator-Tests).
- Warnungen gelten als Fehler (z. B. `:=` aus Variant): immer explizit typisieren.

## Spielüberblick

- **Klassen** (`scripts/data/classes.gd`): Brecher (Nahkampf), Späher (Fernkampf), Hacker (Techno-Magier). Je 6 Fertigkeiten, freigeschaltet über Level 1–10.
- **Dungeons** (`data/dungeons.gd`): Die Ruinen (3 Ebenen, Höhle, Boss Abrissmeister 9000) → Fabrik 7 (3 Ebenen, Räume, Boss Werkmeister Gerd) → Der Kern (2 Ebenen, Boss **MAMA** = Spielende/Sieg). Dazu die Hubstadt „Lager“ mit NPCs.
- **NPCs** (`data/quests.gd`): Brandt (Quests), Dr. Lötzinn (Schmied), Doc Kleber (Heiler), Schrott-Schorsch (Händler), Wirt Heinz (Gasthaus/Rast), Toastbot (Nebenquest). 6 Quests, Hauptkette Erstkontakt → Abrissmeister → Werkmeister → MAMA.
- **Gegner** (`data/enemies.gd`): 12 Normaltypen + 3 Bosse + beschworene Minidrohne; KI-Typen melee/ranged/charger/caster/swarm/boss.
- **Fairness-Designregeln** (nicht aufweichen!):
  - Gegnerangriffe sind **angekündigt** (`actor.pending`, Gefahrenfelder werden markiert und sind immer sichtbar), bevor sie treffen.
  - Trefferchance steht im Tooltip (`ui/hover_text.gd`).
  - Kostenloser Respawn im Lager; 3 Schwierigkeiten (`entspannt`/`normal`/`hart`: Gegnerschaden/EP/Goldverlust in `data/difficulties.gd`).
  - Auto-Erkunden (X), Reisen per Mausklick, Warten (Leertaste).
- **Zugsystem:** Energie/Speed-Ticks (Gegner `speed` 75–135, Spieler 100). Abklingzeiten (`cd`) in Zügen.
- **Persistenz:** `Store` (`presentation/persistence/store.gd`): atomares Speichern nach `user://`, Autosave, Export-/Import-Code (`SaveCodec`, importiert auch die Codes der JS-Version), Optionen. Wenn das Save-Format sich ändert: Format-Version erhöhen und alten Import weiter unterstützen.
- **Optionen** (Menü → Einstellungen, `Store`/`DisplaySettings`): Anzeige Fenster/Vollbild, Fenstergröße, Oberflächengröße (Klein…Riesig, Standard „Groß“ = 1,25), Weltzoom (Auto/2×–4×), VSync, „Wenig Effekte“ (kein Bloom, Regen, Wackeln, Blitze; halb so viele Partikel), Lautstärken, Ton aus. Die Oberfläche skaliert über Godots Stretch-Modus `canvas_items` (+ `content_scale_factor`); das Weltbild wird in `WorldView.resize_to` immer ganzzahlig auf Fensterpixel vergrößert (kein Flimmern bei gebrochenem UI-Faktor).
- **Steuerung:** Maus (Reisen/Angreifen) oder WASD/Pfeile/Numpad, 1–6 Fertigkeiten, F Interagieren, X Auto-Erkunden, Leertaste Warten, H Schnellheilen, R Rasten, G Aufheben, I/K/J Inventar/Charakter/Quests, Esc Menü. Laufen: Taste halten = gleichmäßiger Schritt-Takt (`InputController._poll_movement`, Abfrage per `Input.is_physical_key_pressed`, 45 ms Wartezeit für Diagonalen aus zwei Tasten, danach 230 ms/120 ms); Schritte gleiten linear, wenn sie direkt aufeinander folgen (`ActorView`).

## Architektur

Abhängigkeitsrichtung (nur nach innen): `core` ← `data` ← `domain/world` ← `domain/game` ← `presentation` ← `main`.
**In `domain/` kommen keine Nodes, keine Szenen, kein `Input`, keine Autoloads vor.** Logik spricht mit Darstellung/Audio/UI ausschließlich über
Signale der `GameEvents` (`game.events`). Die Darstellung liest Spielzustand und gibt Befehle über die Game-Fassade/Services/QuestLog; sie verändert ihn nie selbst.

| Ordner (`scripts/`) | Inhalt |
|---|---|
| `core` | Konstanten (`TILE=32`, `SIGHT=9`), `Rng` (seedbar, bitgleich zu JS), `Noise`, `GridOps` (Pfad/FOV), `JsMath` (JS-Zahlenverhalten), `StableSort` |
| `data` | Reine Datentabellen: Klassen, Fertigkeiten, Status, Gegner, Items, Kacheln, Dungeons, Quests/NPCs, Schwierigkeiten, Progression |
| `domain/world` | `Level`, `Actor`/`Player`/Entitäten, Generatoren `gen/` (Höhle, Räume, Stadt, Bevölkerung) |
| `domain/game` | `Game` (Fassade/Zugsteuerung), `GameEvents`, `Ai`, `Combat`, `Skillbook`, `StatusEffects`, `Loot`, `QuestLog`, `Navigator`, `Services` (Handel/Schmied/Heiler/Rast), `SaveCodec`, `PlayerStats` |
| `presentation/world` | `WorldView` mit Teilkomponenten: `TerrainBaker`, `EntityLayer`/`ActorView`, `OverlayLayer` (Gefahr/Pfad/Ziele), `FxLayer`/`GlowLayer`, `LightingLayer` (+ Shader), `FogLayer`, `WeatherLayer`, `CameraRig`, `Effects`, `Particles`, `ArtAtlas`; `WorldEvents` übersetzt Spielsignale in Effekte |
| `presentation/art` | Pixel-Art-Generator für den Helden (`HeroArt`, `PixelBuffer`, `PixelMask`, `PixelColor`, `ActorSprite`, `GlowBlur`, `HeroSprites` mit Cache) |
| `presentation/ui` | Theme/`UiStyle`, `WindowManager` (ein Fenster zugleich), `UiDirector`, `TooltipLayer`, `ItemText` (BBCode-Texte), HUD (`hud/`), Fenster/Dialoge/Bildschirme (`windows/`) |
| `presentation/audio`, `persistence` | `AudioDirector`/`MusicDirector`/Busse; `Store` |
| `presentation/main.gd`, `input_controller.gd` | Kompositionswurzel; Eingabe (Spiel-/Ziel-/Fenstermodus) |

- Explizite Abhängigkeiten per Konstruktor statt Service-Locator; Signalverbindungen über `SignalScope`, damit nichts nach dem Freigeben feuert.
- Neue Inhalte datengetrieben in `scripts/data/*.gd` ergänzen, Ausführungslogik nur wenn nötig in `skillbook.gd`/`ai.gd`/`status_effects.gd`.
- Tests: `tests/` (xUnit-artig, `TestCase`); Hilfen in `tests/support/`.

### Grafik-Pipeline (Qualitätsanspruch ≥ Stoneshard)

- **Gebackene Atlanten** (`assets/art/*.png` + `manifest.json`): Kacheln, Props, Akteure, Icons – deterministisch aus der JS-Version erzeugt und eingecheckt; das Erzeugungswerkzeug existiert nur noch in der Git-History. Neue Grafik entsteht jetzt entweder als PNG/Atlas-Erweiterung oder per Generator.
- **Held** (`presentation/art/`): GDScript-Generator, der Aussehen und Ausrüstung zur Laufzeit zeichnet (5 Posen, gecacht über `HeroSprites`). Er ist bitnah zu JS (Golden-Bildvergleich `tests/golden/hero`, ±2 je Kanal). Rundung wie `Uint8ClampedArray` (`PixelBuffer.round_to_byte`), Polygone als `[x, y]`-Arrays (Doubles).
- **Gelände** (`TerrainBaker`): Level einmal in Texturen backen (Ambient Occlusion, Bodenübergänge, Soft-Light-Variation); Limit < 300 ms je Ebene.
- **Licht** (`LightingLayer` + `light_composite.gdshader`): Multiplikations-Lichtpuffer mit Sichtmasken (Wände werfen Schatten), Bloom, pro Biom Ambientfarbe, Stirnlampe (Intensität 0,66/0,36), Sichtnebel, Regen/Blitze, Partikel. Bei Grafikänderungen immer per Screenshot gegenprüfen (zu dunkle Ruinen und überstrahlter Kern waren Thema; Kennzahlen `tools/light_stats.py`).
- **Schrift:** Pixelify Sans (`assets/fonts`, OFL) mit Symbol-Fallback (`SymbolsSubset.ttf`, Ausschnitt aus DejaVu Sans). Im Web gibt es keine Systemschriften – **jedes neue Sonderzeichen muss in der Schrift oder im Subset vorhanden sein**, sonst erscheint ein Hex-Kästchen.

## Konventionen

- Port-Parität: Verhalten wurde 1:1 aus JS übernommen. **Golden-Werte (`tests/golden/`) niemals ändern, damit ein Test grün wird.** Stolperfallen JS → GDScript (Rundung, Integer-Verhalten, Sortierstabilität, Dictionary-Reihenfolge, Float32 bei `Vector2`) stehen in `docs/GODOT_MIGRATION.md` §5.
- `const`-Dictionaries sind schreibgeschützt: zum Ändern `.duplicate(true)`.
- Kein Zufall aus dem Spiel-`Rng` in der Darstellung: Optik hat eigene `RandomNumberGenerator`.
- Tastatur per physischer Taste (InputMap), unabhängig vom Layout.
- Sichtbare Texte stehen wörtlich Deutsch im Code bzw. in den Datentabellen; keine Übersetzungsschicht.
- Commits: kleine, beschreibende Messages; nie force-pushen (vor Push `git fetch` + mergen, da andere Sessions ins selbe Repo pushen).

## Web-Build (Artifact-Hosting)

- Das Hosting erlaubt max. 32 MiB pro Datei und nur bekannte Endungen (kein `.pck`, kein `.gz`). `tools/export_web.sh` legt `index.wasm` und `index.pck` gzip+Base64-kodiert als `*.b64.txt` ab; ein fetch-Shim in `index.html` entpackt sie per `DecompressionStream`.
- Preset „Web“ ohne Threads, `ensureCrossOriginIsolationHeaders=false`, `window/size/mode.web=0`. Ton startet erst nach dem ersten Klick (Browser-Regel).
- Prüfen mit Playwright (`/opt/node-tools/node_modules/playwright`, Chromium mit `--use-gl=angle --use-angle=swiftshader`): Seite per `python3 -m http.server` aus `build/web_artifact/` ausliefern, ~20 s warten, Screenshot.
- Live-Artifact „ROSTFALL“ (Godot-Web-Build): https://claude.ai/artifact/ENL7X2yLYxPh58nK8u9cdS (Slug `6c41333e-5bce-4637-9a95-914dccdddc0d`). Nach Änderungen neu exportieren und mit `publish_files` (alle Dateien aus `build/web_artifact/`) als neue Version veröffentlichen. Der Artifact-Viewer-Emulator hat kein WebGL: dort lässt sich nur prüfen, dass die Dateien laden und Godot startet (es meldet dann „WebGL2 fehlt“) – die Darstellung per Playwright mit SwiftShader prüfen.

## Teststand

- `tests/run_tests.gd`: **79 Tests grün** – Golden-Vergleiche (RNG, Noise, Grid, alle Level, Beute, Kampfskript je Klasse, Heldenbilder), Save/Load inkl. JS-Codes, Smoke (alle Dungeons/Befehle, 3 Klassen), Paritätstests (`test_parity.gd`), Darstellung und UI in der echten Szene.
- **Kampagnen-Bot** (`tools/campaign.gd -- <klasse> <seed> <max_züge> [ohne]`): führt einen Helden durch Ruinen → Fabrik 7 → Kern. Mit `BotGear` (`tools/bot_gear.gd`) legt der Bot bessere Beute an und geht zwischen den Dungeons und nach jedem Tod ins Lager: Überflüssiges verkaufen, beim Händler kaufen, beim Schmied aufrüsten (bis +5), Heilmittel auffüllen (6 Stück, Reserve 120 Schrauben). Das Argument `ohne` schaltet das ab (alter, karger Bot). Stand 2026-12-06 (6000 Züge je Dungeon, Tode je Ruinen/Fabrik/Kern):
  - **ohne Einkauf:** Hacker (Seeds 1, 2, 3, 7): Sieg über MAMA, 0 Tode. Späher (Seeds 1, 2): Sieg, im Kern 4–6 Tode. Brecher: schafft Ruinen und meist Fabrik mit mehreren Toden, den Kern im Zeitlimit nicht.
  - **mit Einkauf/Schmied:** Brecher Seed 1: Sieg, 0 / 0 / 15 Tode (Endstufe 18). Brecher Seed 2: Ruinen 3 Tode, Fabrik 0, Kern nicht geschafft (6000 Züge, 16 Tode, Stufe 20). Späher Seed 1: Sieg, 0 / 1 / 2 Tode (vorher 4–6 im Kern). Hacker und weitere Seeds noch nicht ausgewertet (mit `tools/campaign.gd` selbst prüfbar).
  Alle drei Bosse (Abrissmeister, Gerd, MAMA) sind automatisiert besiegbar. Der Kern ist der Engpass (viele Tode bei Brecher und Späher) – das ist der erste Kandidat für Balance-Anpassungen (Gegnerwerte, Heilmittel-Menge im Kern), aber erst nach einer Spielprobe, denn der Bot spielt nicht wie ein Mensch.
- Bot-Hänger, die dabei behoben wurden: Gegner hinter Wänden angehen (nur sichtbare), ständiges Ausweichen (erst unter 35 % LP), kein Zug zustande gekommen (Wartezug), gesperrter Diagonalangriff (Seitenschritt).
- Architektur-Reviews (arxitect) liefen pro Phase; offene Schulden unten.

## Offene Punkte / Ideen (nach Priorität)

1. **Balance & Spieltest Spätspiel:** Kampagnen-Bot liefert erste Zahlen (siehe Teststand); Kern prüfen (viele Tode bei Brecher und Späher). Bot noch um mehr Fertigkeiten und Wurfgegenstände erweitern, dann Gegnerwerte, Loot-Raten, Heil-Item-Menge, EP-Kurve anpassen.
2. **Größere Sprites (~48 px):** Figuren sind ~32 px hoch; mehr Detail braucht größere Fläche und Neuausrichtung von Waffen/Ausrüstung (`HeroArt`), Renderer-Sortierung/Offsets. Gegner/NPCs kommen noch aus gebackenen Atlanten – eine Umstellung auf Generatoren wäre dafür die Voraussetzung.
3. **Ruinen wirken dunkel:** Die Messung zeigt, dass das vor allem am Nebel und der Sichtgrenze liegt (nicht an der Ambientfarbe); Stirnlampenradius/Nebelkurve sind der Hebel. Designentscheid nach Spielprobe.
4. **Architektur-Schulden:** typisierte `HeroSpec`/`ActorArt`-Klassen statt Dictionaries; `HeroArt` aufteilen; Farbauflösung pro Primitiv (Performance); zweiphasiges `SaveCodec.load_into`; `Store` teilen; Fachregeln aus der UI in die Domäne; `UiDirector`/`NpcDialog`/`InputController` teilen; einheitliche Signal-/ID-Namen; Option-Schlüssel als Konstanten. Details in `docs/GODOT_MIGRATION.md` (Phase-6/7-Notizen).
5. **Inhalte erweitern:** weitere Ebenen/Nebenquests, Item-Affixe/Set-Items, Fertigkeiten über Stufe 10, Gegner mit Sonderverhalten, mehr Dialoge/Barks.
6. **Qualität/Release:** Barrierefreiheit (Tastaturnavigation in Dialogen, Kontrast), Touch-Steuerung, Performance auf schwachen Geräten, CI für die Tests.

## Bekannte Stolpersteine

- Neue `class_name`-Skripte werden erst nach `godot --headless --path . --import` gefunden (sonst „not declared“).
- `Image.load_from_file` auf `res://` warnt; `JSON.parse_string` und `Marshalls.base64_to_utf8` loggen Engine-Fehler bei Fehleingaben (vorher prüfen).
- Szenentests brauchen `await process_frame` im Runner; Godot meldet beim Beenden Leaks von Ressourcen – harmlos, solange kein `SCRIPT ERROR` im Log steht.
- `build/` und `docs/` tragen eine `.gdignore`, damit der Editor dort keine PNGs importiert (sonst entstehen `.import`-Dateien).
- Level-Generatoren müssen Erreichbarkeit garantieren (Treppen/Spawn verbunden) – nach Änderungen an `scripts/domain/world/gen/` Golden-Tests und mehrere Seeds prüfen.
