import { BUILDINGS } from '../../data/buildings.js';
import { UNITS } from '../../data/units.js';
import { COMMAND, CATEGORY } from '../../data/protocol.js';
import { STRUCTURE_ORDER } from './profile.js';
import { PlacementFinder } from './placement.js';

/**
 * Decides which structure an AI builds next, places it and keeps the base repaired.
 */
export class BasePlanner {
  /** @param {import('../World.js').World} world @param {number} player @param {object} profile */
  constructor(world, player, profile) {
    this.world = world;
    this.player = player;
    this.profile = profile;
    this.placement = new PlacementFinder(world, player);
    this.blockedUntil = new Map();
  }

  update() {
    const world = this.world;
    const p = world.players[this.player];
    if (world.countBuildings(this.player, 'cyard', { completeOnly: true }) === 0) return;
    // the same sidebar model a human sees (queue order/progress still come from queueOf)
    this.options = new Map(world.buildOptions(this.player).map((o) => [o.item, o]));
    const q = world.production.queueOf(this.player, CATEGORY.STRUCTURE);
    if (q.ready) {
      this.placeReady(q.items[0]);
      return;
    }
    if (q.items.length === 0 && !this.savingForHarvester()) {
      const next = this.chooseNext();
      if (next && p.credits >= Math.min(BUILDINGS[next].cost * 0.4, 600)) world.issue(this.player, { type: COMMAND.BUILD, item: next });
    }
    this.repairDamaged();
    this.raiseFunds();
  }

  placeReady(item) {
    const spot = this.placement.find(item);
    if (spot) {
      this.world.issue(this.player, { type: COMMAND.PLACE, item, tx: spot.tx, ty: spot.ty });
      return;
    }
    this.world.issue(this.player, { type: COMMAND.CANCEL, item });
    this.blockedUntil.set(item, this.world.time + 45);
  }

  canBuild(item) {
    if ((this.blockedUntil.get(item) || 0) > this.world.time) return false;
    return this.isAvailable(item);
  }

  /** Item allowed by the mission tech list and all its structure prerequisites stand. */
  isAvailable(item) {
    const option = this.options?.get(item);
    return !!option && option.prerequisitesMet;
  }

  chooseNext() {
    const world = this.world;
    const p = world.players[this.player];
    const count = (t) => world.countBuildings(this.player, t);
    const surplus = p.powerProduced - p.powerUsed;
    if (this.canBuild('power') && surplus < 25 && count('power') < 10) return 'power';
    const nearCap = p.storage > 0 && p.credits > p.storage - 250 && p.credits < p.storage + 300;
    if (this.canBuild('silo') && nearCap && count('silo') < 4) return 'silo';
    for (const [type, n] of STRUCTURE_ORDER) {
      if (BUILDINGS[type].weapon && n > this.profile.turrets) continue;
      if (count(type) >= n || !this.canBuild(type)) continue;
      const need = -(BUILDINGS[type].power || 0);
      if (need > 0 && surplus - need < 0 && this.canBuild('power')) return 'power';
      return type;
    }
    return null;
  }

  /** True while the AI has a refinery but no harvester and could build one: keep the money for it. */
  savingForHarvester() {
    const world = this.world;
    if (world.countBuildings(this.player, 'refinery', { completeOnly: true }) === 0) return false;
    if (world.units.some((u) => !u.dead && u.owner === this.player && u.isHarvester)) return false;
    return this.isAvailable('harvester');
  }

  /** Emergency: no income and not enough money – cancel other spending and sell expendables. */
  raiseFunds() {
    const world = this.world;
    const p = world.players[this.player];
    if (!this.savingForHarvester()) return;
    const prod = world.production;
    const vq = prod.queueOf(this.player, CATEGORY.VEHICLE);
    const remaining = UNITS.harvester.cost - (vq.items[0] === 'harvester' ? vq.spent : 0);
    if (p.credits >= remaining) return;
    for (const category of [CATEGORY.STRUCTURE, CATEGORY.INFANTRY, CATEGORY.AIR]) {
      for (const item of prod.queueOf(this.player, category).items) world.issue(this.player, { type: COMMAND.CANCEL, item });
    }
    if (p.credits >= remaining) return;
    const expendable = ['silo', 'wall', 'repairpad', 'hangar', 'techcenter', 'rturret', 'turret', 'radar', 'barracks'];
    for (const type of expendable) {
      if (world.protectedStructures.has(type)) continue;
      const b = world.buildings.find((x) => !x.dead && x.owner === this.player && x.type === type);
      if (b) {
        world.issue(this.player, { type: COMMAND.SELL, id: b.id });
        return;
      }
    }
  }

  repairDamaged() {
    const world = this.world;
    const p = world.players[this.player];
    if (p.credits < 500) return;
    for (const b of world.buildings) {
      if (b.dead || b.owner !== this.player || b.repairing || !b.complete) continue;
      if (b.hp < b.maxHp * 0.6) world.issue(this.player, { type: COMMAND.SET_REPAIR, id: b.id, enabled: true });
    }
  }
}
