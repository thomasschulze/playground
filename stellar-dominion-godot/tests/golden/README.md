# Golden Traces

Erzeugt von `node tools/golden/make_traces.mjs` aus der JS-Sim (`difficulty:'normal'`, `aiForHuman:true`, 10.800 Ticks).

- `data_dump.json`: alle Data-Tabellen als JSON (von `tools/golden/gen_data.mjs`)
- `mission_<n>.json`:
  - `map`: FNV-1a-32-Hashes (hex) über `terrain` (Bytes), `resource` (uint16 little-endian),
    `springs` (`x,y;`), `decor` (`kind,x,y,variant;`, x/y in 1e-4-Einheiten), `zones` (`x,y,radius` jeweils in 1e-4-Einheiten, `;`)
  - `samples`: alle 60 Ticks `{tick, hash, units, buildings}`. Hash über den String
    `tick|u<id>,<type>,<owner>,<x>,<y>,<hp>;…|b<id>,<type>,<owner>,<hp>;…|<credits P0>,<credits P1>,…`
    (Units/Buildings nach id sortiert; Zahlen = `Math.round(v*1e4)`)
  - `events`: Ereignisanzahl nach Typ über den ganzen Lauf; `end`: Missionsende (falls vor `ticks`)

Neu erzeugen nur, wenn sich das JS-Verhalten absichtlich ändert (nicht während des Ports).
