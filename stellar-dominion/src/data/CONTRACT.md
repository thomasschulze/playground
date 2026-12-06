# STELLAR DOMINION – Layer Contract

This file is the single source of truth for how the layers talk to each other.
Dependency direction (never the other way round):

```
app ──► ui ──► gfx ──► data
 │       │      ▲
 │       └──────┼──► sim ──► data
 └──► audio ────┘          (audio, gfx, ui only READ the sim read-model)
```

* `src/data`  – pure constant tables (no logic, no DOM). Everybody may import.
* `src/sim`   – deterministic simulation. **No DOM, no `Math.random`, no `Date`, no audio, no canvas.**
                Must run in Node (`node --test`). Imports only `src/data`.
* `src/gfx`   – canvas drawing (sprites, terrain, effects, font, planets). Reads the sim read-model
                (plain fields documented below) but never imports sim code and never mutates it.
* `src/audio` – WebAudio SFX, generative music, voice announcer. Never imports sim/gfx.
* `src/ui`    – screens, HUD, input, camera. Uses gfx for drawing, issues sim commands.
* `src/app`   – bootstrap, main loop, scene switching, persistence, event routing.

Coordinates: the simulation uses **tile units** (float). The centre of tile (tx,ty) is (tx+0.5, ty+0.5).
Rendering multiplies by `TILE` (24 px). Angles are **radians**, 0 = east (+x), +π/2 = south (+y, screen down).
Altitude `z` (tiles) is drawn `z * TILE * ALTITUDE_DRAW_FACTOR` px higher (gfx `altitudePx(z)`); sim picking
uses the same factor. Rectangles name their unit: `viewPixels` (world px) for gfx, `viewTiles` for audio/sim.

Shared vocabulary (also in the protocol below): `owner`/`player` = player index (or `NEUTRAL` = -1);
`item` = a buildable kind in commands, production and placement; `entityType` = the kind of an existing
entity in events; `kind` = `'unit' | 'building'` on every entity.

**Protocol module** `src/data/protocol.js` – the single definition of the sim's command and event
vocabulary: `EVENT` (event type names), `EVENT_TYPES` (array) + `isEventType(type)`, `COMMAND` (command
type names), `BLOCKED_BY` (why an item cannot be queued), `CATEGORY`/`CATEGORIES` (production
categories), `MESSAGE_KIND` (`messagePosted.kind`), `MISSION_STATUS` (`mission.status`), `LOSS_REASON`
(`missionLost.reason`) and the JSDoc unions `Command` / `SimEvent`. Every layer imports the constants
instead of spelling the strings.

**Read-model types** `src/data/readModel.js` – JSDoc typedefs (no runtime code) for the shapes in §1/§2:
`UnitView`, `BuildingView`, `Entity`, `BuildOption`, `PlayerStats`, `PlayerView`, `MissionView`,
`TileRect`, `ScreenRect`. ui/gfx/audio type their parameters with these instead of sim classes.

---

## 1. Simulation read-model (fields gfx / ui / audio may read – never write)

```js
sim.tick              // int
sim.time              // seconds since mission start
sim.map = {
  w, h,               // tiles
  biome,              // key into BIOMES
  seed,               // int
  terrain,            // Uint8Array(w*h)  Terrain ids
  resource,           // Uint16Array(w*h) crystal amount per tile (0..RESOURCE_MAX)
  resourceVersion,    // int, increments whenever resource[] changes
  initialResource,    // Uint16Array(w*h) amounts at mission start (for stained-ground rendering)
  springs: [{x, y}],  // crystal springs (tile coords) – regrow crystals around them
  decor:   [{kind, x, y, variant}], // purely visual doodads: 'boulder'|'crater'|'wreck'|'bones'|'ruin'
  zones:   [{x, y, radius}],        // start zones; zones[i] belongs to player i (camera start)
}
sim.players[i] = {
  index, name, faction, color,   // color = TEAM_COLORS key
  isHuman, team,                 // same team = allied
  credits, storage,              // storage = credit cap
  powerProduced, powerUsed,
  hasRadar,                      // radar built AND powered
  defeated,
  fog: { explored: Uint8Array(w*h), visible: Uint8Array(w*h), version: int }, // 1 = yes
}
sim.units[] = {                  // alive units only
  kind: 'unit',
  id, type, owner,               // owner = player index or NEUTRAL (-1)
  x, y, z,                       // tile coords; z = altitude in tiles (0 ground, ~1 air, dropship varies)
  facing, turretFacing,          // radians
  hp, maxHp,
  moving,                        // bool – currently travelling
  animTime,                      // seconds, advances while moving (walk cycles, track scroll)
  fireFlash,                     // seconds left of muzzle flash (>0 → draw flash)
  targetId,                      // current weapon target id or 0
  squad,                         // infantry: current visible soldier count (1..def.squad)
  cargoFill,                     // harvester: 0..1 fill ratio
  harvesting,                    // harvester: currently mining (dust/sparkle anim)
  submerged,                     // beast: true while underground (draw only ripples/sand trail)
  state,                         // free-form string for anim/debug: 'idle','move','attack','harvest','unload','deploy','land','eat'...
  rank,                          // 0..2 veterancy stars
}
sim.buildings[] = {
  kind: 'building',
  id, type, owner, tx, ty, w, h,
  hp, maxHp,
  buildProgress,                 // 0..1 construction animation after placement (1 = done)
  turretFacing, fireFlash,       // turrets / citadel
  producing,                     // bool: production running (factory lights, smoke, etc.)
  powered,                       // bool: owner has enough power
  repairing,                     // bool: being repaired (draw wrench sparkle)
  docked,                        // refinery: unit id currently unloading or null
}
sim.projectiles[] = { id, type, x, y, z, angle, owner, age }   // type: 'shell'|'rocket'|'missile'|'plasma'
sim.mission = {
  id, title,
  objectives: [{ text, done }],   // shown in HUD / pause menu
  timer,                          // seconds remaining for timed objectives or null
  progress,                       // e.g. { harvested: 3200, goal: 8000 } or null
  status,                         // MISSION_STATUS: 'running' | 'won' | 'lost'
}
sim.stats[player] = { unitsBuilt, unitsLost, unitsKilled, buildingsBuilt, buildingsLost, buildingsKilled, harvested }
```

## 2. Simulation API (used by ui / app)

`createWorld` returns a frozen `SimulationApi` (src/sim/SimulationApi.js): the read-model above plus the
methods below – nothing else. Sim internals (systems, `emit`, `addUnit`, …) are not reachable.
The read-model getters return the **live** sim objects (no copies, for speed): treat them as read-only
views – the facade documents but does not enforce that.

```js
import { createWorld, ALTITUDE_DRAW_FACTOR, categoryOf } from './sim/index.js';
import { EVENT, COMMAND, BLOCKED_BY, CATEGORY, MISSION_STATUS } from './data/protocol.js';

const sim = createWorld(missionDef, { difficulty: 'easy'|'normal'|'hard', aiForHuman?: boolean });
                                    // aiForHuman: an AI also plays player 0 (attract mode / soak tests)
sim.step();                         // advance exactly one TICK_DT
sim.issue(player, command) → bool   // see Commands; false = rejected (not owner, defeated, invalid …)
sim.drainEvents() → SimEvent[]      // events produced since the last drain (then cleared)
sim.getEntity(id)                   // live unit or building, or null
sim.pick(x, y)                      // topmost unit (air first) or building at float tile coords, or null
                                    //   uses the drawn position (y - z*ALTITUDE_DRAW_FACTOR); skips submerged / dropships
sim.unitsInRect(x0, y0, x1, y1, owner?)  // units whose drawn position is inside the tile rect
sim.canPlace(player, item, tx, ty) → bool  // structure footprint free, buildable, explored
sim.canDeploy(unitId) → bool        // deployable unit (MCV) could unfold where it stands
sim.canAttack(unitId, targetId) → bool  // the unit's weapon can engage the target at all
                                    //   (air/ground, warhead vs armor, target targetable)
sim.canEnter(unitId, targetId) → bool   // same rule the `enter`/`attack` commands use: harvester→own
                                    //   refinery, vehicle→own repair pad, engineer→hostile building
sim.areEnemies(ownerA, ownerB) → bool   // NEUTRAL is hostile to everyone
sim.baseCenter(owner) → {x, y}      // construction yard or HQ (def.hq), else any structure, else start zone
sim.isVisible(player, x, y)  sim.isExplored(player, x, y)   // fog; fractional coords are floored
sim.buildOptions(player) → BuildOption[] = [{
  item, category,                   // category: CATEGORY.* (categoryOf(item))
  name, cost,                       // German display name, credits
  prerequisitesMet,                 // all required structure types are standing
  missing,                          // structure types still missing (empty when prerequisitesMet)
  canQueue,                         // a `build` command would be accepted right now
  blockedBy,                        // null | BLOCKED_BY.PREREQUISITES | QUEUE_FULL | STRUCTURE_IN_PROGRESS
  queued,                           // how many of this item are in its queue
  progress,                         // 0..1 for the item at the head of the queue
  ready,                            // structure finished, waiting for placement
  paused,                           // head item waits for credits
}]
// ALTITUDE_DRAW_FACTOR = 0.5 (also in data/constants.js)
```

### Commands (`sim.issue(player, cmd)`, types = `COMMAND.*`)
```js
{ type: 'move',       ids: [..], x, y }       // tile coords of destination
{ type: 'attackMove', ids: [..], x, y }       // move but engage every enemy met on the way
{ type: 'attack',     ids: [..], targetId }   // engineers given an enemy building capture/sabotage it
{ type: 'stop',       ids: [..] }               // accepted when at least one own unit is listed
{ type: 'harvest',    ids: [..], x, y }       // harvester to a resource tile
{ type: 'enter',      ids: [..], targetId }   // engineer→enemy building, harvester→own refinery, vehicle→repair pad
{ type: 'deploy',     id }                    // MCV → construction yard
{ type: 'build',      item }                  // start/queue production (structure or unit type)
{ type: 'cancel',     item }                  // cancel one queued/in-progress item (refund)
{ type: 'place',      item, tx, ty }          // place a finished structure
{ type: 'sell',       id }
{ type: 'setRepair',  id, enabled }           // idempotent: start/stop repairing a structure
```
Unit orders are context-sensitive in the UI (left click); the sim only receives explicit commands.

## 3. Events (`sim.drainEvents()`, types = `EVENT.*`)
All events: `{ type, ...payload }`. Names are past-tense facts; the four *alerts* describe a condition and
are throttled by the sim. `owner` is always the player the event is about; entity kinds travel in
`entityType`, buildable kinds in `item`. Coordinates are tiles.
```
weaponFired          {sourceId, weapon, x, y, targetX, targetY, owner}  // muzzle + target position (float tiles)
weaponImpacted       {weapon, warhead, x, y, splash}               // projectile or bullet hit
exploded             {x, y, size(1..4), owner}                      // destruction explosions
unitDied             {id, entityType, owner, x, y, killerOwner}
buildingDestroyed    {id, entityType, owner, tx, ty, w, h, killerOwner}
buildingPlaced       {id, entityType, owner, tx, ty, w, h}         // footprint: integer top-left + size
buildingCompleted    {id, entityType, owner}
productionStarted    {owner, item, category}
productionCompleted  {owner, item, category}                        // structure ready to place / unit rolled out
unitSpawned          {id, entityType, owner, x, y}
harvestUnloaded      {owner, amount, x, y}
deployed             {owner, id, x, y}        deployFailed {owner}
sold                 {owner, entityType, tx, ty, w, h}
captured             {id, entityType, owner, previousOwner}         // owner = new owner
underAttack          {owner, targetId, x, y, targetKind, isHarvester}  // targetKind 'unit'|'building'; alert, ≥ 8 s per owner and kind
lowPower             {owner}                  // alert
silosNeeded          {owner}                  // alert
insufficientFunds    {owner}                  // alert
beastSurfaced        {id, x, y}
beastAte             {id, x, y, victimEntityType, victimOwner}
dropshipArrived      {id, x, y, owner}        dropshipLanded {id, x, y, owner}    dropshipDeparted {id, owner}
reinforcementsArrived {owner}
messagePosted        {text, kind}             // MESSAGE_KIND: 'hint' | 'objective' | 'warning' (mission scripts, for player 0)
objectiveCompleted   {index}
missionWon           {}        missionLost {reason}           // reason: LOSS_REASON.DEFEAT
playerDefeated       {owner}
```
A soak test asserts that every emitted type passes `isEventType`.

## 4. Graphics API (`src/gfx/index.js`, used by ui / app)

```js
const gfx = createGraphics();             // builds palettes + font; sprites built lazily & cached
gfx.font.draw(ctx, text, x, y, { color, align:'left'|'center'|'right', shadow, scale })
gfx.font.measure(text, scale) → width;    gfx.font.wrap(text, width) → lines;   gfx.font.lineHeight
gfx.createWorldRenderer(sim) → wr         // prerenders terrain for this world
wr.draw(ctx, viewPixels, opts)            // viewPixels = { x, y, w, h } camera rect in world PIXELS, drawn at ctx origin
   opts = { player, selection:Set<id>, hoverId, showHealthAll, time,
            placement: { item, tx, ty, valid, cells?:bool[w*h], player? } | null }
wr.handleEvent(simEvent)                  // particles/explosions/debris/decals (gfx/effects/EventEffects.js)
wr.update(dt)                             // advance particles, delayed effects, ambient emitters
wr.drawMinimap(ctx, rect, opts)           // rect = {x, y, w, h} on screen; opts = { player, viewPixels, radarOn }
                                          //   (static noise when radar off)
wr.minimapToTile(sx, sy, {x, y, w, h}) → {x, y} | null   // pure; pass the rect used for drawMinimap
gfx.icon(item, color) → canvas ICON_W×ICON_H   // sidebar build icon for a unit/structure type
gfx.unitSprite(type, color, { facing, frame }) → Sprite   // menus / cut-scenes; facing in radians (sim convention),
                                          //   Sprite = { canvas, ox, oy, draw(ctx, x, y) }
gfx.explosionFrames(size 1..4) → Sprite[] // preview / menu effects
gfx.planet(biome, size, rotation, opts) → canvas   // pixel-art planet for galaxy map / briefing
gfx.starfield(w, h, seed, tint) → canvas
gfx.createCanvas(w, h) → canvas           // DOM canvas or OffscreenCanvas; ui never calls document.createElement
gfx.ui → { panel(ctx,x,y,w,h,style), button(ctx,x,y,w,h,label,state,opts), bar(ctx,x,y,w,h,ratio,color,opts),
           vbar(ctx,x,y,w,h,ratio,color,marker), caption(ctx,x,y,w,text), cursor(ctx, kind, x, y, t) }
          // cursor kinds: 'default','move','attack','select','enter','deploy','harvest','sell','repair','place','nope','scroll-n'...
gfx.palette → named UI colours (+ team / crystal ramps, teamColor(key))
export { ICON_W, ICON_H, drawBrackets, drawHealthBar }
```
The sprite cache and terrain renderer are private to the facade.
Per-type visual rules live in `gfx/world/unitVisuals.js`: `unitVisual(type)` (barrel length, selection box,
flying, dust/smoke) and `structureVisual(type)` (head barrel, core glow colour, chimney smoke).

## 5. Audio API (`src/audio/index.js`)

```js
const audio = createAudio({ env: window });   // never throws; silent without Web Audio
audio.available; audio.unlocked;          // Web Audio supported / context created
audio.unlock();                           // call on first user gesture
audio.sfx(name, { volume, pan });         // names: SFX_NAMES (exported by audio/index.js)
audio.music.play(trackKey, { fade, intensity });  audio.music.stop({ fade });   // TRACK_KEYS (exported)
audio.music.setIntensity(0..1); audio.music.current; audio.music.intensity
audio.voice.say(key); audio.voice.setEnabled(bool); audio.voice.enabled; audio.voice.speaking   // VOICE_KEYS
audio.voice.onLine(fn) → unsubscribe      // subtitles: fn({ key, text, priority }) per announcer line
audio.setVolumes({ master, music, sfx, voice }); audio.getVolumes(); audio.setMuted(bool)
audio.uiClick(); uiHover(); uiConfirm(); uiError(); uiTyping(); uiSelect(); uiAckMove(); uiAckAttack()
const director = audio.createDirector({ player, getViewTiles: () => ({ x, y, w, h }), adaptiveMusic? })
                                          // player = local player; camera view in TILE units (camera.viewTiles)
director.handleEvent(simEvent); director.handleEvents(simEvents)   // SFX + voice with throttling & positional pan
director.update();                        // REQUIRED every frame: drives adaptive music intensity
```
