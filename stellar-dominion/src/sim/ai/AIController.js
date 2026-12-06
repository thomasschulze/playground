import { aiProfile } from './profile.js';
import { BasePlanner } from './BasePlanner.js';
import { ProductionPlanner } from './ProductionPlanner.js';
import { ArmyCommander } from './ArmyCommander.js';
import { COMMAND } from '../../data/protocol.js';
import { ringSearch } from '../core/geometry.js';
import { isNavIdle } from '../systems/navigation.js';

const THINK_INTERVAL = 0.5;

/**
 * Computer player. Issues the same commands as a human through `world.issue`.
 */
export class AIController {
  /**
   * @param {import('../World.js').World} world
   * @param {number} player
   * @param {{difficulty?:string, aggression?:number, overrides?:object}} cfg
   *        overrides: profile fields to replace (e.g. a cautious stand-in for the human player)
   */
  constructor(world, player, cfg = {}) {
    this.world = world;
    this.player = player;
    this.profile = { ...aiProfile(cfg.difficulty || world.difficulty, cfg.aggression ?? 0.5), ...(cfg.overrides || {}) };
    this.timer = 0.1 + player * 0.13;
    this.base = new BasePlanner(world, player, this.profile);
    this.production = new ProductionPlanner(world, player, this.profile);
    this.army = new ArmyCommander(world, player, this.profile);
  }

  update(dt) {
    this.timer -= dt;
    if (this.timer > 0) return;
    this.timer = THINK_INTERVAL;
    const p = this.world.players[this.player];
    if (p.defeated) return;
    this.deployMcv();
    this.base.update();
    this.production.update();
    this.army.update();
  }

  deployMcv() {
    const world = this.world;
    if (world.countBuildings(this.player, 'cyard') > 0) return;
    const mcv = world.units.find((u) => !u.dead && u.owner === this.player && u.def.special === 'deploy');
    if (!mcv || !isNavIdle(mcv)) return;
    if (world.canDeploy(mcv.id)) {
      world.issue(this.player, { type: COMMAND.DEPLOY, id: mcv.id });
      return;
    }
    const spot = this.findDeploySpot(mcv);
    if (spot) world.issue(this.player, { type: COMMAND.MOVE, ids: [mcv.id], x: spot.x, y: spot.y });
  }

  /** Nearest tile (centre, tile coords) within 9 tiles where the MCV could unfold, or null. */
  findDeploySpot(mcv) {
    const { map, deployment } = this.world;
    return ringSearch(Math.floor(mcv.x), Math.floor(mcv.y), 9, (x, y) =>
      map.inBounds(x, y) && deployment.canDeployAt(mcv, map.idx(x, y)) ? { x: x + 0.5, y: y + 0.5 } : null, 1);
  }
}
