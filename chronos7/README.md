# CHRONOS-7 – Eine Zeitreise in Pixeln

Ein Point-and-Click-Adventure in Ich-Perspektive, gebaut mit **Godot 4.5**, **Dialogic 2**,
**Pixelorama**, **Laigter** und **LMMS**. Du wachst nachts im Labor von Professorin Zeitler auf.
Mit der Zeitmaschine CHRONOS-7 reist du in den Urwald vor 150 Millionen Jahren, auf die Burg
Rabenfels im Jahr 1347 und zur Raumstation Aurelia im Jahr 2287. Jeder Sprung verbraucht einen
Resonator. An jedem Ort musst du ein Rätsel lösen, um einen neuen zu bekommen. Mit drei
Resonatoren geht es zurück nach Hause.

## Starten

```bash
godot --path .                  # Spiel (Vollbild; F11 wechselt)
godot --path . -e               # Editor
```

Steuerung:
- Linksklick benutzt.
- Rechtsklick oder langes Tippen sieht an.
- Maus an den oberen Rand oder `I` öffnet das Inventar.
- Ein Gegenstand wird zum Cursor („Benutze X mit Y“). Rechtsklick legt ihn zurück.
- `H` zeigt die Hotspots, `Esc` öffnet das Menü.
- Untertitel überspringt man per Klick.

## Tests

```bash
godot --headless --path . -s tests/run_tests.gd
```

Die Tests prüfen:
- Domäne: Zeitmaschine, Inventar und Zustand.
- Komplettes Durchspielen über die Session-API.
- Konsistenz zwischen Logik und Räumen: Jeder Hotspot hat eine Klickfläche, die Manifest-Dateien
  existieren, Timelines und Signale sind vorhanden.

Bei Fehlern endet das Programm mit einem Exit-Code ungleich 0.

Screenshots ohne Bildschirm:

```bash
xvfb-run -a -s "-screen 0 1440x810x24" godot --path . --rendering-driver opengl3 -- --shot=cockpit --out=/tmp/cockpit.png
```

Verfügbare Motive: `title`, `intro`, `lab`, `cockpit`, `inventory`, `travel`.

## Exportieren

Die Vorlagen sind in `export_presets.cfg` definiert: Linux x86_64, Windows x86_64 und Web ohne Threads.
Web ohne Threads läuft auf jedem statischen Hoster, auch ohne COOP/COEP-Header.

```bash
godot --headless --path . --export-release Linux build/linux/chronos7.x86_64
godot --headless --path . --export-release Windows build/windows/chronos7.exe
godot --headless --path . --export-release Web build/web/index.html
```

Für Hosting mit 32-MiB-Grenze pro Datei (z. B. als Artifact):

```bash
tools/export_web.sh
```

Das Skript exportiert nach `build/web/` und schreibt dann `build/web_artifact/`. Dort liegen
`index.wasm` und `index.pck` gzip- und Base64-kodiert als `*.b64.txt` (~12 MB statt 38 MB; das
Hosting erlaubt nur bekannte Dateitypen). Ein kleiner fetch-Shim entpackt sie im Browser.
Im Browser startet das Spiel im Fenster, ohne Vollbild-Anfrage. Ton gibt es ab dem ersten Klick.

## Aufbau

| Schicht | Ordner | Inhalt |
|---|---|---|
| Domäne | `scripts/domain/` | Zeitmaschine, Ziele, Inventar, Kombinationen, Spielzustand. Reines GDScript ohne Szenenbaum. |
| Anwendung | `scripts/app/` | `GameSession` (Interaktionen, Navigation, Speichern), `StateView`, Autoload `Session`. |
| Inhalt | `content/` | Gegenstände, Ziele, Story-Texte und die Rätsel-Logik pro Gebiet (`content/logic/*.gd`), Dialogic-Timelines und -Figuren. |
| Darstellung | `scripts/presentation/` | `main.gd` (Aufbau und Modus-Ablauf), `input/` (`VerbResolver`: eine Auflösung für Hover und Klick; `PressGesture`), Räume aus Manifesten (`rooms/`), UI (`ui/`), Effekte und Shader (`fx/`), Audio, Dialog-Brücke, Screenshot-Regie. |
| Grafik | `assets/rooms/<gebiet>/<raum>/` | **Austauschbare Raumordner:** `room.json` + PNG-Ebenen (+ Normal-Maps). |

Räume werden zur Laufzeit aus `room.json` gebaut. Eine neue Grafikquelle wie Blender-Renderings
ersetzt einfach die Dateien eines Raumordners. Format und Werkzeuge beschreibt
[docs/ART_PIPELINE.md](docs/ART_PIPELINE.md).

## Werkzeuge

- **Grafik:** `python3 tools/art/build.py` erzeugt Paletten, Items, UI und alle Räume. Die Räume
  kommen aus freien Assets (`third_party/candidates`, Lizenzen in `CREDITS.md`), je Epoche ein
  Importer: `tools/art/importers/scifi.py` (Labor, Cockpit, Station), `urwald.py`, `burg.py`.
  Fotos werden exakt ÷4 verkleinert, Pixel-Art nur 1:1 verwendet, je Gebiet eine Palette.
  Die Stufen Laigter-Normal-Maps (`tools/art/stages/normals.py`) und Pixelorama-Projekte
  (`tools/art/stages/pxo.py`) laufen danach automatisch.
- **Musik:** `tools/music/render.sh` macht aus LMMS-Projekten (`compose.py` → `.mmp`) OGG-Dateien
  in `assets/audio/` und erzeugt die Soundeffekte.
- **Dialoge:** `godot --headless --path . -s tools/dialogic/build_dialogic.gd` erzeugt die Figuren
  und registriert die Timelines.

Benötigt werden Python 3 mit numpy und Pillow, Node (nur für die Platzhalter aus der alten Version),
LMMS 1.2, ffmpeg und Laigter (optional).

## Stand

Spielbar von Anfang bis Ende: drei Epochen (Urwald, Burg 1347, Station Aurelia 2287) plus Labor
und Cockpit, Dialoge, Musik, Reise-Effekt, Speichern, Abspann mit Credits, 26 Tests inkl.
komplettem Durchspielen. Grafik: Sci-Fi-Epochen aus den gemalten Hintergründen von technopeasant,
Urwald und Burg aus Pixel-Art von knik1985 und Luis Zuno (ansimuz), jeweils bearbeitet, beleuchtet
und auf 480×270 gebracht. Die Zeitmaschine erscheint in den Epochen als Portal-Shader.
