import { UNIT_WEIGHTS } from './profile.js';
import { COMMAND, CATEGORY } from '../../data/protocol.js';

/**
 * Keeps an AI's harvester count up and spends spare credits on a weighted army mix.
 */
export class ProductionPlanner {
  /** @param {import('../World.js').World} world @param {number} player @param {object} profile */
  constructor(world, player, profile) {
    this.world = world;
    this.player = player;
    this.profile = profile;
  }


  update() {
    const world = this.world;
    const p = world.players[this.player];
    const prod = world.production;
    let harvesters = 0;
    let army = 0;
    for (const u of world.units) {
      if (u.dead || u.owner !== this.player) continue;
      if (u.isHarvester) harvesters++;
      else if (u.weapon) army++;
    }
    const options = new Map(world.buildOptions(this.player).map((o) => [o.item, o]));
    const vq = prod.queueOf(this.player, CATEGORY.VEHICLE);
    const refineries = world.countBuildings(this.player, 'refinery', { completeOnly: true });
    const wanted = Math.min(this.profile.maxHarvesters, Math.round(refineries * this.profile.harvestersPerRefinery));
    const queuedHarvesters = vq.items.filter((i) => i === 'harvester').length;
    if (harvesters + queuedHarvesters < Math.max(wanted, refineries > 0 ? 1 : 0) && options.get('harvester')?.prerequisitesMet) {
      if (harvesters === 0 && vq.items.length && vq.items[0] !== 'harvester') {
        // no income at all: put the harvester first
        for (const item of [...vq.items]) world.issue(this.player, { type: COMMAND.CANCEL, item });
      }
      world.issue(this.player, { type: COMMAND.BUILD, item: 'harvester' });
      return;
    }
    if (harvesters === 0 && refineries > 0) return;
    if (p.credits < this.profile.reserve || army >= this.profile.maxArmy) return;
    for (const category of [CATEGORY.INFANTRY, CATEGORY.VEHICLE, CATEGORY.AIR]) {
      if (prod.queueOf(this.player, category).items.length >= 2) continue;
      const choices = Object.entries(UNIT_WEIGHTS).filter(([item]) => {
        const o = options.get(item);
        return o && o.category === category && o.canQueue;
      });
      const pick = world.rng.weighted(choices);
      if (pick) world.issue(this.player, { type: COMMAND.BUILD, item: pick });
    }
  }
}
