# CONTRACT_GODOT – Abbildung des Schichtvertrags auf GDScript

Maßgeblich bleibt `../stellar-dominion/src/data/CONTRACT.md` (Schichten, Koordinaten, Befehle, Ereignisse). Dieses Dokument
hält nur die Abweichungen fest, die der Port zwangsläufig mitbringt. **Befehle und Ereignisse sind wertgleich zum JS**:
`Dictionary` mit denselben (camelCase-)Schlüsseln und Typnamen (`Protocol.Command.*`, `Protocol.Event.*` als `StringName`),
damit Golden Traces vergleichbar bleiben. Nur **Objektfelder** sind snake_case.

## Zugang

```gdscript
var sim: SimulationApi = Sim.create_world(MissionDefs.mission_by_id(1), { "difficulty": "normal", "aiForHuman": false })
sim.step()                          # genau ein TICK_DT (1/60 s)
sim.issue(0, { "type": "move", "ids": [3, 4], "x": 12.5, "y": 8.5 })   # → bool
for e in sim.drain_events(): ...    # Array[Dictionary]
```

`SimulationApi` (RefCounted) ist das einzige Gesicht der Sim: Read-Model-Getter plus die Methoden unten. GDScript kann
Objekte nicht einfrieren; „intern unerreichbar“ wird deshalb durch `tests/test_architecture.gd` erzwungen (ui/app/gfx
dürfen nur `SimulationApi`, `Sim` und Read-Model-Typen benutzen) und durch `tests/test_simulation_api.gd` (die API
bietet keine internen Dienste an). Die Getter liefern **lebende** Objekte, Lesen ist erlaubt, Schreiben nicht.

## Methoden (JS → GDScript)

| JS | GDScript |
|---|---|
| `step()` `issue(p,c)` `drainEvents()` | `step()` `issue(p, c)` `drain_events()` |
| `getEntity(id)` → Objekt oder `null` | `get_entity(id)` → `Entity` oder `null` |
| `pick(x,y)` `unitsInRect(x0,y0,x1,y1,owner?)` | `pick(x, y)` `units_in_rect(x0, y0, x1, y1, owner = -2)` |
| `canPlace` `buildOptions` `canDeploy` | `can_place` `build_options` `can_deploy` |
| `canAttack` `canEnter` `areEnemies` | `can_attack` `can_enter` `are_enemies` |
| `baseCenter(owner)` → `{x,y}` | `base_center(owner)` → `Vector2` |
| `isVisible(p,x,y)` `isExplored(p,x,y)` | `is_visible(p, x, y)` `is_explored(p, x, y)` |

`NEUTRAL` = `-1`, `owner = -2` bei `units_in_rect` bedeutet „alle Besitzer“.

## Felder (JS → GDScript, alle anderen heißen gleich)

| JS | GDScript |
|---|---|
| `maxHp` `turretFacing` `fireFlash` `targetId` | `max_hp` `turret_facing` `fire_flash` `target_id` |
| `animTime` `cargoFill` | `anim_time` `cargo_fill` |
| `buildProgress` | `build_progress` |
| `player.isHuman` `powerProduced` `powerUsed` `hasRadar` | `is_human` `power_produced` `power_used` `has_radar` |
| `player.name` | `player_name` |
| `map.seed` | `map.seed_value` |
| `map.resourceVersion` `map.initialResource` | `map.resource_version` `map.initial_resource` |
| `map.terrain` `map.resource` | `PackedByteArray` / `PackedInt32Array` (statt Uint8/Uint16Array) |
| `map.springs: [{x,y}]` | `Array[Vector2i]` |
| `map.zones` `map.decor` | `Array[Dictionary]` (`x`, `y`, `radius` / `kind`, `x`, `y`, `variant`) |
| `fog.explored` `fog.visible` `fog.version` | `PackedByteArray`, `PackedByteArray`, `int` |
| `mission.timer` (`null` = kein Timer) | `mission.timer` (`-1.0` = kein Timer) |
| `mission.progress` (`null`) | `mission.progress` (`{}` = keine Anzeige) |
| `mission.status` | `StringName` aus `Protocol.MissionStatus` |
| `buildOptions[i].blockedBy` | `null` oder `StringName` aus `Protocol.BlockedBy` |
| Gebäude `docked` (`null`) | `docked` (`0` = niemand) |
| `unit.order` (`null`) | `Order` oder `null` |

`Unit` und `Building` erben von `Entity` (`kind` ist `&"unit"` / `&"building"`, zusätzlich `is_building`).

## Numerik

* Ganzzahl-Semantik des JS (`|0`, `>>>`, `Math.imul`, `Math.round`) steckt in `scripts/sim/core/bits.gd`.
* Die Sim benutzt keine Zufalls- oder Zeitfunktionen der Engine; Zufall ausschließlich über `Rng` (mulberry32).
* Verifiziert: Karten-Hashes (`tests/test_maps.gd`) und alle 180 Zustands-Hashes pro Mission über 3 Spielminuten
  (`tests/test_trace.gd`) stimmen bit-genau mit der JS-Sim überein; der KI-gegen-KI-Soak (`-- --long`) liefert dasselbe
  Missionsergebnis wie JS.
