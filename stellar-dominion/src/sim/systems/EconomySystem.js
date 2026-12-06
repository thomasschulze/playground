import { RESOURCE_MAX } from '../../data/terrain.js';
import { EVENT } from '../../data/protocol.js';

const REPAIR_RATE = 0.04; // share of max hp per second
const REPAIR_COST_FACTOR = 0.5; // full repair costs half the build cost
const PAD_HEAL_RATE = 30; // hp per second
const PAD_COST_FACTOR = 0.4;
const SPRING_INTERVAL = 4;
const SPRING_GROWTH = 110;
const SPRING_RADIUS = 3;

/**
 * Power, credit storage, radar availability, structure repair, repair pads
 * and crystal regrowth around springs.
 */
export class EconomySystem {
  /** @param {import('../World.js').World} world */
  constructor(world) {
    this.world = world;
    this.springTimer = SPRING_INTERVAL;
    /** @type {Map<number, boolean>} player index → had enough power at the last update (low-power edge detection) */
    this.powerOk = new Map();
  }

  update(dt) {
    this.updatePower();
    this.repairStructures(dt);
    this.servicePads(dt);
    this.growCrystals(dt);
  }

  updatePower() {
    const world = this.world;
    const radar = new Set();
    for (const p of world.players) {
      p.powerProduced = 0;
      p.powerUsed = 0;
      p.storage = 0;
    }
    for (const b of world.buildings) {
      if (b.dead || !b.complete) continue;
      const p = world.players[b.owner];
      if (!p) continue;
      const power = b.def.power || 0;
      if (power > 0) p.powerProduced += power * (0.5 + 0.5 * (b.hp / b.maxHp));
      else p.powerUsed -= power;
      p.storage += b.def.storage || 0;
      if (b.def.special === 'radar') radar.add(p.index);
    }
    for (const p of world.players) {
      p.powerProduced = Math.round(p.powerProduced);
      const ok = p.powerProduced >= p.powerUsed;
      if (!ok && this.powerOk.get(p.index) !== false && p.powerUsed > 0) world.emit(EVENT.LOW_POWER, { owner: p.index });
      this.powerOk.set(p.index, ok);
      p.hasRadar = radar.has(p.index) && ok;
    }
    for (const b of world.buildings) {
      if (!b.dead) b.powered = this.powerOk.get(b.owner) !== false;
    }
  }

  repairStructures(dt) {
    const world = this.world;
    for (const b of world.buildings) {
      if (b.dead || !b.repairing) continue;
      if (b.hp >= b.maxHp) {
        b.repairing = false;
        continue;
      }
      const p = world.players[b.owner];
      const heal = Math.min(b.maxHp - b.hp, Math.max(8, b.maxHp * REPAIR_RATE) * dt);
      const cost = heal * ((b.def.cost * REPAIR_COST_FACTOR) / b.maxHp);
      if (p.credits < cost) {
        b.repairing = false;
        continue;
      }
      p.credits -= cost;
      b.hp += heal;
    }
  }

  servicePads(dt) {
    const world = this.world;
    const map = world.map;
    for (const b of world.buildings) {
      if (b.dead || b.def.special !== 'repair' || !b.complete) continue;
      b.producing = false;
      if (!b.powered) continue;
      const p = world.players[b.owner];
      for (const i of b.tiles(map.w)) {
        const u = world.getEntity(map.unitAt[i]);
        if (!u || u.owner !== b.owner || !u.isVehicle || u.hp >= u.maxHp || u.moving) continue;
        const heal = Math.min(u.maxHp - u.hp, PAD_HEAL_RATE * dt);
        const cost = heal * ((u.def.cost * PAD_COST_FACTOR) / u.maxHp);
        if (p.credits < cost) continue;
        p.credits -= cost;
        u.hp += heal;
        b.producing = true;
      }
    }
  }

  growCrystals(dt) {
    const world = this.world;
    const map = world.map;
    if (map.springs.length === 0) return;
    this.springTimer -= dt;
    if (this.springTimer > 0) return;
    this.springTimer = SPRING_INTERVAL;
    let changed = false;
    for (const s of map.springs) {
      for (let tries = 0; tries < 3; tries++) {
        const x = s.x + world.rng.int(-SPRING_RADIUS, SPRING_RADIUS);
        const y = s.y + world.rng.int(-SPRING_RADIUS, SPRING_RADIUS);
        if (!map.inBounds(x, y)) continue;
        const i = map.idx(x, y);
        if (!map.canHoldResource(i) || map.buildingAt[i] !== 0) continue;
        if (map.resource[i] >= RESOURCE_MAX) continue;
        map.resource[i] = Math.min(RESOURCE_MAX, map.resource[i] + SPRING_GROWTH);
        changed = true;
        break;
      }
    }
    if (changed) map.touchResources();
  }
}
