# CONTRACT_GODOT – Abbildung des Schichtvertrags auf GDScript

Maßgeblich bleibt `../stellar-dominion-js/src/data/CONTRACT.md` (Schichten, Koordinaten, Befehle, Ereignisse). Dieses Dokument
hält nur die Abweichungen fest, die der Port zwangsläufig mitbringt. **Befehle und Ereignisse sind wertgleich zum JS**:
`Dictionary` mit denselben (camelCase-)Schlüsseln und Typnamen (`Protocol.Command.*`, `Protocol.Event.*` als `StringName`),
damit Golden Traces vergleichbar bleiben. Nur **Objektfelder** sind snake_case.

## Zugang

```gdscript
var sim: SimulationApi = Sim.create_world(MissionDefs.mission_by_id(1), { Sim.OPT_DIFFICULTY: "normal", Sim.OPT_AI_FOR_HUMAN: false })
sim.step()                          # genau ein TICK_DT (1/60 s)
sim.issue(0, { "type": "move", "ids": [3, 4], "x": 12.5, "y": 8.5 })   # → bool
for e in sim.drain_events(): ...    # Array[Dictionary]
```

Die Sim hat zwei Gesichter (beide RefCounted, beide in `scripts/sim/`):

* `SimView` – **lesende** Basis: Read-Model-Getter (`tick`, `time`, `map`, `players`, `units`, `buildings`, `projectiles`,
  `mission`, `stats`) und alle Abfragen (`get_entity`, `pick`, `units_in_rect`, `can_*`, `build_options`, `are_enemies`,
  `base_center`, `is_visible`, `is_explored`, `can_see`, `is_marked_on_radar`). `stats` ist ein `Array[PlayerStats]`
  (benannte Zähler; `snapshot()` friert den Stand ein). gfx und alle UI-Lesekomponenten (Auswahl, Hover, Seitenleiste, Befehlsauflösung)
  tippen auf diesen Typ; er hat weder `step` noch `issue` noch `drain_events`.
* `SimulationApi extends SimView` – ergänzt `step`, `issue`, `drain_events`. Nur wer die Sim antreibt (`GameSession` – privat, Leser
  sehen `GameSession.view: SimView` –, `ShotDirector`, Tests) hält sie; `Sim.create_world` liefert sie. Die UI gibt Befehle ausschließlich über
  einen `issue`-Callable (`GameController.issue`) aus, nie über die Api.

GDScript kann Objekte nicht einfrieren; „intern unerreichbar“ wird deshalb durch `tests/test_architecture.gd` erzwungen (ui/app/gfx
dürfen von `sim` nur `SimView`, `SimulationApi`, `Sim` und Read-Model-Typen benutzen; gfx/audio sogar nur `SimView`) und durch
`tests/test_simulation_api.gd` (SimView hat keine Steuerung, die API bietet keine internen Dienste an). Die Getter liefern
**lebende** Objekte, Lesen ist erlaubt, Schreiben nicht.

Begriffe in den Signaturen: `player` = Spielerindex 0..n-1 (Befehle, Nebel, Baumodell), `owner` = Besitzer-Id einer Entity
(Spielerindex oder `NEUTRAL`). Koordinaten sind Tile-Koordinaten als `float` (Tile-Mitte = Ganzzahl + 0.5); `tx`/`ty` sind
ganzzahlige Tile-Indizes; Pixel kennt die Sim nicht. Je Methode steht der Einheitenhinweis im Doc-Kommentar von `SimView`.

`Sim.create_world(mission, options)`: Optionsschlüssel als Konstanten `Sim.OPT_DIFFICULTY` (`"difficulty"`) und
`Sim.OPT_AI_FOR_HUMAN` (`"aiForHuman"`), Werte wertgleich zum JS; unbekannte Schlüssel melden `push_warning`.

## Methoden (JS → GDScript)

| JS | GDScript |
|---|---|
| `step()` `issue(p,c)` `drainEvents()` | `step()` `issue(p, c)` `drain_events()` (nur `SimulationApi`) |
| `getEntity(id)` → Objekt oder `null` | `get_entity(id)` → `Entity` oder `null` |
| `pick(x,y)` `unitsInRect(x0,y0,x1,y1,owner?)` | `pick(x, y)` `units_in_rect(x0, y0, x1, y1, owner = -2)` |
| `canPlace` `buildOptions` `canDeploy` | `can_place` `build_options` (→ `Array[BuildOption]`) `can_deploy` |
| `canAttack` `canEnter` `areEnemies` | `can_attack` `can_enter` `are_enemies(owner_a, owner_b)` |
| `baseCenter(owner)` → `{x,y}` | `base_center(owner)` → `Vector2` |
| `isVisible(p,x,y)` `isExplored(p,x,y)` | `is_visible(p, x, y)` `is_explored(p, x, y)` |
| (Sichtbarkeitsregel der Renderer, neu) | `can_see(player, entity)` `is_marked_on_radar(player, entity)` |

`NEUTRAL` = `-1`, `owner = -2` (`Const.OWNER_ANY`, auch `SimView.OWNER_ANY`) bei `units_in_rect` bedeutet „alle Besitzer“.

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
| `mission.progress` (`null`) | `mission.progress`: `MissionProgress` (`harvested`, `goal`) oder `null` = keine Anzeige |
| `mission.objectives` (`[{text, done}]`) | `Array[MissionObjective]` (`text`, `done`); `mission.open_objective()` = erstes unerfülltes oder `null` |
| `mission.status` | `StringName` aus `Protocol.MissionStatus` |
| `buildOptions[i]` (Dictionary) | `BuildOption` (`sim/entities/build_option.gd`, typisierte Felder, s. u.) |
| `buildOptions[i].blockedBy` | `BuildOption.blocked_by`: `StringName` aus `Protocol.BlockedBy`, `&""` = nicht blockiert |
| Gebäude `docked` (`null`) | `docked` (`0` = niemand) |
| `unit.order` (`null`) | `Order` oder `null` |

`Unit` und `Building` erben von `Entity`. Einziges Klassifikationsfeld ist `is_building`; `kind` (`&"unit"` / `&"building"`) ist daraus
abgeleitet (für Ereignis-Dictionaries). Aus der Definition einmalig abgeleitete Flags: `Building.is_wall` / `is_walkable` / `is_dock` /
`is_repair_pad`, `Unit.is_harvester` / `is_deployer` / `is_scripted` / `is_beast` / `is_dropship` (kein `def.get(...)` in Verbrauchern).

`BuildOption` (Read-Model, Momentaufnahme je Abruf): `item`, `category`, `display_name`, `cost`, `description` (leer ohne `desc` der Definition),
`power` (Energiebilanz des Gebäudes, 0 sonst; beides rein lesend aus der Definition, ohne Einfluss auf den Zustands-Hash), `prerequisites_met`, `missing`,
`can_queue`, `blocked_by`, `queued`, `progress`, `ready`, `paused`; Hilfen `is_structure()`, `is_queued()`.
Befehle und Ereignisse bleiben Dictionaries (camelCase, wertgleich zum JS).

## Numerik

* Ganzzahl-Semantik des JS (`|0`, `>>>`, `Math.imul`, `Math.round`) steckt in `scripts/sim/core/bits.gd`.
* Die Sim benutzt keine Zufalls- oder Zeitfunktionen der Engine; Zufall ausschließlich über `Rng` (mulberry32).
* Verifiziert: Karten-Hashes (`tests/test_maps.gd`) und alle 180 Zustands-Hashes pro Mission über 3 Spielminuten
  (`tests/test_trace.gd`) stimmen bit-genau mit der JS-Sim überein; der KI-gegen-KI-Soak (`-- --long`) liefert dasselbe
  Missionsergebnis wie JS.
