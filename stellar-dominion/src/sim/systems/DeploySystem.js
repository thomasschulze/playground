import { BUILDINGS } from '../../data/buildings.js';
import { EVENT } from '../../data/protocol.js';
import { setDestination, haltNav, nearestFreeTile } from './navigation.js';
import { ORDER } from './orders.js';

/** How often an MCV waits for its own units to clear the footprint before giving up. */
const DEPLOY_CLEAR_ATTEMPTS = 24;
const DEPLOY_CLEAR_WAIT = 0.25;

/**
 * MCV deployment rules: footprint, blockers, stepping own units aside and unfolding
 * into the structure named by the unit definition (`deploysTo`).
 * Used by the command handler, the order system (retries), the AI and World.canDeploy.
 */
export class DeploySystem {
  /** @param {import('../World.js').World} world */
  constructor(world) {
    this.world = world;
  }

  /** Size [w,h] of the structure a deployable unit unfolds into. */
  footprintSize(u) {
    return BUILDINGS[u.def.deploysTo].size;
  }

  /** Top-left tile of the structure if the unit deployed while standing on `tile`. */
  footprintAt(u, tile) {
    const { w } = this.world.map;
    const [fw, fh] = this.footprintSize(u);
    return { tx: (tile % w) - ((fw - 1) >> 1), ty: ((tile / w) | 0) - ((fh - 1) >> 1) };
  }

  /** Top-left tile of the structure the unit would unfold into where it stands. */
  footprint(u) {
    return this.footprintAt(u, this.world.map.tileIndexAt(u.x, u.y));
  }

  /** Whether `u` could unfold while standing on `tile` (own units there would step aside). */
  canDeployAt(u, tile) {
    const world = this.world;
    const { tx, ty } = this.footprintAt(u, tile);
    const [w, h] = this.footprintSize(u);
    return world.map.footprintFree(tx, ty, w, h, {
      allowUnit: (id) => {
        if (id === u.id) return true;
        const e = world.getEntity(id);
        return !e || e.owner === u.owner;
      },
    });
  }

  /** Whether a deployable unit could unfold at its current position. */
  canDeploy(u) {
    return !!u && u.def.special === 'deploy' && this.canDeployAt(u, this.world.map.tileIndexAt(u.x, u.y));
  }

  /** Own ground units standing on (or entering) the future footprint. */
  blockers(u) {
    const map = this.world.map;
    const { tx, ty } = this.footprint(u);
    const [w, h] = this.footprintSize(u);
    const out = [];
    for (let y = ty; y < ty + h; y++) {
      for (let x = tx; x < tx + w; x++) {
        const id = map.inBounds(x, y) ? map.unitAt[map.idx(x, y)] : 0;
        const e = id && id !== u.id ? this.world.getEntity(id) : null;
        if (e && !out.includes(e)) out.push(e);
      }
    }
    return out;
  }

  /** Sends blockers to the nearest free tiles outside the footprint. */
  clearFootprint(u, blockers) {
    const world = this.world;
    const map = world.map;
    const { tx, ty } = this.footprint(u);
    const [w, h] = this.footprintSize(u);
    const inside = (i) => {
      const x = i % map.w, y = (i / map.w) | 0;
      return x >= tx && x < tx + w && y >= ty && y < ty + h;
    };
    for (const b of blockers) {
      const tile = nearestFreeTile(world, b.x, b.y, b.moveClass, 6, inside);
      if (tile < 0) continue;
      const c = map.tileCenter(tile);
      b.order = { type: ORDER.MOVE, x: c.x, y: c.y };
      b.targetId = 0;
      setDestination(world, b, tile);
    }
  }

  /**
   * Unfolds a deployable unit. Own units on the footprint are asked to step aside first;
   * the unit then retries (OrderSystem) until the area is clear or it gives up.
   * @returns {boolean} whether the request was accepted
   */
  deploy(player, id, attempt = 0) {
    const world = this.world;
    const u = world.getEntity(id);
    if (!u || u.dead || u.owner !== player || u.def.special !== 'deploy') return false;
    if (u.nextTile >= 0 || u.nav) {
      haltNav(u);
      u.order = { type: ORDER.DEPLOY, wait: 0, attempt };
      return true;
    }
    const blockers = this.canDeploy(u) ? this.blockers(u) : null;
    if (!blockers || attempt > DEPLOY_CLEAR_ATTEMPTS) {
      u.order = null;
      world.emit(EVENT.DEPLOY_FAILED, { owner: player });
      return false;
    }
    if (blockers.length) {
      this.clearFootprint(u, blockers);
      u.order = { type: ORDER.DEPLOY, wait: DEPLOY_CLEAR_WAIT, attempt: attempt + 1 };
      return true;
    }
    const { tx, ty } = this.footprint(u);
    world.despawn(u);
    const b = world.addBuilding(u.def.deploysTo, player, tx, ty, { complete: false });
    world.emit(EVENT.DEPLOYED, { owner: player, id: b.id, x: b.x, y: b.y });
    return true;
  }
}
