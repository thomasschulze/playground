import { NEUTRAL } from '../../data/constants.js';
import { COMMAND } from '../../data/protocol.js';
import { ORDER } from '../systems/orders.js';

const DEFENCE_RADIUS = 12;

/**
 * Controls an AI army: defends the base against intruders and launches growing
 * attack waves against hostile players at intervals from the AI profile.
 */
export class ArmyCommander {
  /** @param {import('../World.js').World} world @param {number} player @param {object} profile */
  constructor(world, player, profile) {
    this.world = world;
    this.player = player;
    this.profile = profile;
    this.nextWave = profile.firstWave;
    this.waveSize = profile.waveSize;
    this.waves = 0;
    /** Ids of units currently assigned to an attack wave (AI bookkeeping, not unit state). */
    this.waveIds = new Set();
  }

  update() {
    const world = this.world;
    const army = world.units.filter((u) => !u.dead && u.owner === this.player && u.weapon && !u.isHarvester);
    const alive = new Set(army.map((u) => u.id));
    for (const id of this.waveIds) if (!alive.has(id)) this.waveIds.delete(id);
    this.defend(army);
    this.launchWave(army);
    this.pushWaves(army);
  }

  /** Nearest hostile unit within the defence radius of any own structure. */
  findIntruder() {
    const world = this.world;
    const own = world.buildings.filter((b) => !b.dead && b.owner === this.player && !b.def.wall);
    if (own.length === 0) return null;
    let best = null;
    let bestD = DEFENCE_RADIUS;
    for (const e of world.units) {
      if (!e.targetable || e.owner === NEUTRAL || !world.areEnemies(this.player, e.owner)) continue;
      for (const b of own) {
        const d = Math.hypot(e.x - b.x, e.y - b.y);
        if (d < bestD) {
          bestD = d;
          best = e;
        }
      }
    }
    return best;
  }

  defend(army) {
    const intruder = this.findIntruder();
    if (!intruder) return;
    const base = this.world.baseCenter(this.player);
    const ids = army
      .filter((u) => !this.waveIds.has(u.id) || Math.hypot(u.x - base.x, u.y - base.y) < DEFENCE_RADIUS + 6)
      .filter((u) => !u.order || u.order.type === ORDER.MOVE || (u.order.type === ORDER.ATTACK && !this.world.getEntity(u.order.targetId)))
      .filter((u) => !(intruder.isAir && !u.weapon.air))
      .map((u) => u.id);
    if (ids.length) this.world.issue(this.player, { type: COMMAND.ATTACK, ids, targetId: intruder.id });
  }

  launchWave(army) {
    const world = this.world;
    if (world.time < this.nextWave) return;
    const idle = army.filter((u) => !this.waveIds.has(u.id) && !u.order);
    if (idle.length < this.waveSize) {
      if (world.time > this.nextWave + this.profile.waveInterval) this.nextWave = world.time + 30; // keep saving up
      return;
    }
    const target = this.chooseTarget(world.baseCenter(this.player));
    if (!target) return;
    // send the wave, keep the rest home as a garrison
    const wave = idle.sort((a, b) => b.maxHp - a.maxHp).slice(0, this.waveSize);
    for (const u of wave) this.waveIds.add(u.id);
    world.issue(this.player, { type: COMMAND.ATTACK_MOVE, ids: wave.map((u) => u.id), x: target.x, y: target.y });
    this.waves++;
    this.nextWave = world.time + this.profile.waveInterval;
    this.waveSize = Math.min(this.profile.maxWave, this.waveSize + this.profile.waveGrowth);
  }

  /** Wave units that finished their attack-move push on to the next target. */
  pushWaves(army) {
    const stalled = army.filter((u) => this.waveIds.has(u.id) && !u.order && !this.world.getEntity(u.targetId));
    if (stalled.length === 0) return;
    const c = { x: stalled[0].x, y: stalled[0].y };
    const target = this.chooseTarget(c, true);
    if (target) this.world.issue(this.player, { type: COMMAND.ATTACK_MOVE, ids: stalled.map((u) => u.id), x: target.x, y: target.y });
  }

  /** Harvesters sometimes, otherwise the closest hostile structure. */
  chooseTarget(from, nearestOnly = false) {
    const world = this.world;
    if (!nearestOnly && world.rng.chance(0.3)) {
      const harv = this.nearest(from, world.units.filter((u) => u.isHarvester && !u.dead && world.areEnemies(this.player, u.owner) && u.owner !== NEUTRAL));
      if (harv) return harv;
    }
    const structures = world.buildings.filter((b) => !b.dead && world.areEnemies(this.player, b.owner) && !b.def.wall);
    const s = this.nearest(from, structures);
    if (s) return s;
    return this.nearest(from, world.units.filter((u) => u.targetable && u.owner !== NEUTRAL && world.areEnemies(this.player, u.owner)));
  }

  nearest(from, list) {
    let best = null;
    let bestD = Infinity;
    for (const e of list) {
      const d = Math.hypot(e.x - from.x, e.y - from.y);
      if (d < bestD) {
        bestD = d;
        best = e;
      }
    }
    return best;
  }
}
