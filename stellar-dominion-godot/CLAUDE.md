# STELLAR DOMINION (Godot-Port) – Hinweise für Claude

Port des Browser-RTS `../stellar-dominion/` (JS) nach Godot 4.5.1, GDScript mit statischen Typen, Renderer
`gl_compatibility`, 640×360-Pixel-Art, deutsche Oberfläche. Plan: `../stellar-dominion/docs/GODOT_PORT_PLAN.md`.
Das JS-Projekt bleibt unverändert (Referenz, Bake-Quelle, Orakel für Golden Traces). `rostfall/`, `chronos7/` nicht anfassen.

## Befehle

```bash
godot --headless --path . --import                 # nach Asset-Änderungen
godot --headless --path . -s tests/run_tests.gd    # alle Tests (muss grün sein; --long für den vollen Soak)
godot --path .                                     # spielen
xvfb-run -a -s "-screen 0 1280x720x24" godot --path . --rendering-driver opengl3 -- --shot=game --mission=1 --tick=600 --out=/tmp/s.png
node tools/golden/make_traces.mjs                  # Golden Traces aus der JS-Sim → tests/golden/
```

Godot 4.5.1 liegt unter `/usr/local/bin/godot`. Nach neuen `class_name`-Skripten einmal `godot --headless --path . --import`
laufen lassen (Klassen-Cache), sonst melden Tests „Identifier not declared“. Ohne Cache-Neuaufbau keine `pkill -f`.

## Schichten (wie `CONTRACT.md` des JS-Projekts)

```
app ──► ui ──► gfx ──► data
 │       └──► sim ──► data        ui/app erreichen sim NUR über SimulationApi
 └──► audio ──► data              gfx/audio lesen nur das Read-Model
```

`scripts/sim/**` und `scripts/data/**`: kein `Node`, `Engine`, `Time`, `randf/randi`, kein `preload` aus gfx/ui/audio/app
(prüft `tests/test_architecture.gd`).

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

## Offene Punkte

- Phasen 4–8 siehe Plan (Bake, Grafik, Audio, UI/App, Export).
