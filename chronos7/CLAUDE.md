# CHRONOS-7 – Hinweise für Claude

Point-and-Click-Adventure in Ich-Perspektive über eine Zeitmaschine. Godot 4.5.1 (GDScript, Renderer
`gl_compatibility`), Dialogic 2, Grafik 480×270 Pixel-Art, Vollbild mit Pixel-Skalierung. Spieltexte
sind deutsch, Bezeichner englisch. Die Nutzer-Sprache ist Deutsch.

## Spiel

- Labor 2026 (Prof. Zeitler, Intro per Tonband-Dialog) → Cockpit der CHRONOS-7 → drei Epochen → zurück.
- Jeder Sprung kostet einen Resonator. In jeder Epoche gibt es ein Rätsel, das einen neuen liefert.
  Mit drei Resonatoren im Kern ist die Heimkehr möglich, danach kommt der Abspann mit Statistik und Credits.
- **Labor:** Werkzeugschrank → Ersatzsicherung → Hochspannungsschrank → Strom → Maschine.
- **Urwald (150 Mio. v. Chr.):** Feuerstein, Farnwedel, Ast und Liane sammeln. Ast an der Lava ergibt
  eine Fackel. Farnwedel und Liane ergeben einen Kescher, damit fängt man den Urfisch. Der Fisch geht an
  die Echse, dann ist die Höhle frei. Mit dem Feuerstein löst man den Bernstein-Resonator.
- **Burg Rabenfels 1347:** In der Wachstube gibt es Zange, Wachplan (Losung „Donnerwetter“) und
  Kupferdraht (Zange in die Esse). Mit der Losung lässt die Wache dich durch (Dialogic-Timeline).
  Im Turm: Glaskolben, am Brunnen mit Wasser füllen, mit Draht zur Leidener Flasche bauen. Am
  Blitzableiter entsteht der Blitz-Resonator.
- **Station Aurelia 2287:** Tafel mit Gründungsjahr (Code 2219), Multitool, Drohne. Am Kaffeeautomaten
  gibt es eine Mikrozelle, damit wird die Drohne aktiv. Am Terminal den Code eingeben, dann ist der Reaktor
  offen. Die Drohne holt den Plasma-Resonator (Signal `station.drohne_holt`).
- Szenen-IDs: `lab`, `cockpit`, `urwald.{lichtung,vulkan,felsen,hoehle}`, `burg.{hof,schmiede,turm}`
  (die Schmiede heißt im Spiel „Wachstube“), `station.{bucht,kontrolle,reaktor,terminal}`.

## Befehle

```bash
godot --path .                                   # spielen (F11 Vollbild, H Hotspots, I Inventar)
godot --headless --path . -s tests/run_tests.gd  # 26 Tests inkl. komplettem Durchspielen, muss grün sein
godot --headless --path . --import               # nach Asset-Änderungen
xvfb-run -a -s "-screen 0 1440x810x24" godot --path . --rendering-driver opengl3 -- --shot=cockpit --out=/tmp/c.png
tools/export_web.sh                              # Web-Build für Artifact-Hosting → build/web_artifact/
godot --headless --path . --export-release Linux build/linux/chronos7.x86_64
godot --headless --path . --export-release Windows build/windows/chronos7.exe
python3 tools/art/build.py [lab cockpit urwald burg station items ui palettes]
python3 tools/art/importers/{scifi,urwald,burg}.py [--preview DIR] [--no-stages]
```

## Architektur (Schichten, Abhängigkeiten nur nach innen)

- `scripts/domain/`: reines RefCounted ohne Szenenbaum (`GameState`, `Inventory`, `TimeMachine`,
  `Destination`, `ItemDef`, `Combination`, `MachineResult` mit `Refusal`-Enum).
- `scripts/app/`: `GameSession` als Composition Root, `World` (validiert Inhalte), `Interaction`,
  `ActionContext` ⊃ `StateView`, `MachineControl` ⊃ `MachineView`, `Navigator`, `TravelService`,
  `GameEvents`, `SaveService`, Autoload `Session` als Fassade (Signale in Vergangenheitsform).
- `content/`: `ChronosContent`, `items.gd`, `destinations.gd`, `story.gd` (alle UI- und Abspanntexte),
  `logic/<gebiet>_logic.gd` als Hotspot-Dictionaries über `HotspotKit` (geprüft von `HotspotDef.make`
  und `World._validate`), Dialogic-Timelines und -Figuren unter `content/dialogic/`.
- `scripts/presentation/`: `main.gd` (Modus-Ablauf), `input/verb_resolver.gd` (Hover und Klick),
  `rooms/room_builder.gd` (baut Räume aus `room.json`), `rooms/cockpit_room.gd`, `ui/`, `fx/` (Shader,
  u. a. `portal.gdshader`), `audio/`, `dialog/dialog_bridge.gd` (einziger Dialogic-Zugang),
  `shot_director.gd` (Screenshots).
- Pickup-Flags heißen `picked-up:<item_id>`. Zustandsebenen in `room.json` nutzen `when` (mit `!` invertiert).
- Für größere Code-Änderungen ist das arxitect-Plugin vorgesehen: Implementieren → 3 Reviewer
  (OO, Clean Architecture, API) → iterieren.

## Grafik-Pipeline (siehe `docs/ART_PIPELINE.md`)

- Räume sind austauschbare Ordner `assets/rooms/<gebiet>/<raum>/`: `room.json` (Ebenen, Lichter mit
  Flicker-Modi, Partikel-Presets, Shader-Effekte, Marker, Readouts, Hotspot-Polygone) plus PNG-Ebenen
  und Normal-Maps.
- Quelle sind freie Assets in `third_party/candidates/` (nur die genutzten Dateien plus Lizenztexte;
  `CHRONOS7_ASSETS` kann auf einen vollständigen Download zeigen). Lizenzen stehen in `CREDITS.md`
  bzw. `docs/credits/*.md`.
  - Sci-Fi (Labor, Cockpit, Station): technopeasant „Retro-futuristic Spaceship Backdrops“, CC0.
    Fotos werden exakt ÷4 verkleinert (1920×1080 → 480×270).
  - Urwald: knik1985 „Pixel Jungle“ (**CC-BY 3.0**) plus ansimuz-Pakete.
  - Burg: Gothicvania (ansimuz, CC0).
  - Warped Caves (ansimuz) ist **CC-BY 3.0**. Namensnennung im Abspann (`story.gd` → `credits`)
    nicht entfernen.
- Regeln:
  - Pixel-Art nur 1:1 oder ganzzahlig skalieren; erweitern per `tile_x`/`extend_top`.
  - Eine k-means-Palette pro Gebiet (`art_src/palettes/*_assets.gpl`).
  - Die Zeitmaschine erscheint in den Epochen als Portal-Shader.
  - Keine Steampunk-Optik.
  - Zielstil: Primordia, Whispers of a Machine, Technobabylon.
  - Die Nutzerin bzw. der Nutzer hat prozedurale Grafik und Blender-Renderings ausdrücklich abgelehnt.
- Die Importer sind deterministisch. Ein Neubau aus `third_party/` ergibt bitgleiche Ebenen.
- Stufen nach dem Import: Laigter-Normal-Maps (`tools/art/stages/normals.py`) und Pixelorama-`.pxo`
  (`tools/art/stages/pxo.py`) unter `art_src/`.
- Musik: `tools/music/compose.py` → LMMS-`.mmp` → `tools/music/render.sh` → OGG in `assets/audio/`.

## Web-Build (Artifact-Hosting)

- Das Hosting erlaubt maximal 32 MiB pro Datei und nur bekannte Endungen (kein `.pck`, kein `.gz`).
- `tools/export_web.sh` legt `index.wasm` und `index.pck` gzip+Base64-kodiert als `*.b64.txt` ab. Ein
  fetch-Shim in `index.html` dekodiert und entpackt sie per `DecompressionStream`.
- Weitere Einstellungen: `ensureCrossOriginIsolationHeaders=false`, Preset ohne Threads,
  `window/size/mode.web=0`. Ton startet erst nach dem ersten Klick.
- Live-Artifact „CHRONOS-7“: https://claude.ai/artifact/4X3MeRqBvRxNwtuf7GZyq2
- Sicherung „CHRONOS-7 – Projektsicherung“: https://claude.ai/artifact/86MvKWWAfbXzG3hEZRhDgq

## Offene Punkte

**Grafik und Spiel**
- Per Skript gezeichnete Ergänzungen (offener Schrank, Fenster und Notiz im Labor, Echse, Drohne)
  wirken flacher als die gemalten Hintergründe.
- Labor und Station sind sehr dunkel und blaustichig.
- Die Jahresanzeige im Cockpit (`cockpit_room.gd`) wird vom dunklen Ambient-Licht abgedunkelt und
  erscheint blass statt bernsteinfarben. Sie sollte vom Ambient-Tint ausgenommen werden.
- Bei GL Compatibility zeichnet ein PointLight2D auf beleuchteten Ebenen ohne Normal-Map
  Streifen-Artefakte. Die Urwald-Himmel sind deshalb `unshaded`; andere Gebiete prüfen.
- `shot_director.gd` kennt nur `title`, `intro`, `lab`, `cockpit`, `inventory`, `travel`.
  Ein generischer Modus für Szenen-IDs und Flag-Zustände fehlt (die Asset-Agenten nutzten
  Scratch-Skripte).
- Alte Platzhalter-Quellen (`tools/art/rooms/`, `tools/art/placeholders/`, `art_src/<gebiet>/<raum>/`)
  liegen noch neben den neuen Importern und können entfernt werden. `js_rooms.py` verweist auf die alte
  JS-Version.
- Der Windows-Export (~100 MB) passt als normales ZIP nicht unter 32 MiB. In der Sicherung liegt er als
  LZMA-ZIP (mit 7-Zip entpacken).

**Architektur-Vorschläge** (alle Reviews APPROVED, nur SUGGESTION-Stufe)
- API-010: In `docs/ART_PIPELINE.md` (Stufentabelle) steht noch `height` statt `height_map`.
- API-013: `Subtitles.queue_drained` feuert auch beim Pausieren und Entpausieren. Es soll nur feuern,
  wenn eine Zeile lief und die Queue leer ist.
- API-014: `HotspotKit` hält seine Parameterreihenfolge nicht ein (`replace_item`, `exit_to`,
  `machine_entrance`).
- API-016: `TravelEffect.play(…, progress_override)` ist nur für Tooling gedacht. Besser ist
  `show_frame_for_tooling`, und `playing` sollte nur lesbar sein.
- API-017: Boolesche Positionsparameter wie `begin_for_tooling(true, false)` und
  `CornerIcons.set_sound` → `show_muted`.
- API-018: Ein Begriff für den getragenen Gegenstand (`carried` vs. `selected_item` vs. `set_item`).
- API-019: Öffentlich schreibbarer Zustand (`InventoryBar.is_open`, `DialogBridge.current`,
  `HotspotArea.active`) sollte über Getter laufen.
- API-020: Parameter mit Unterstrich am Ende (`set_value(key, value_)`, `move_to(scene_id_)`).
- API-021: `Destination.window_view_id` → `window_view_override`, `dial_year_label` → `dial_year_override`.
- API-022: Readout-Schlüssel `"value"` → `"value_key"`; bei unbekanntem `at_hotspot` soll eine Warnung kommen.
- OO-009: Manche UI-Texte sind noch hart kodiert, statt aus `story.gd` zu kommen.
- OO-010: Die Liste der Licht-Modi steht an drei Stellen.
- OO-011: Der Gebietsteil der Szenen-ID wird an drei Stellen geparst.
- OO-012: Zwei Regeln sind doppelt formuliert.
- OO-013: `AudioDirector` hat eine hart kodierte Gebiet→Musik-Tabelle, die `main.gd` direkt liest.
- OO-014: Die Lampenlogik im Cockpit wiederholt die Verfügbarkeitsregeln der Maschine.
- CA-007: Zwischen `room.json` und Logik gibt es nur teilweise geprüfte String-Verträge.
- CA-008: Story-Texte stecken in einem untypisierten Dictionary.
- CA-009: Die Jahresformatierung liegt in der Domäne (`Destination`).
- CA-010: Einige Content-IDs und Pfade sind in der Darstellung hart kodiert.
- Erledigt: API-015 (`stat_labels.seconds`).
