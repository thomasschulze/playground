import { BUILDINGS } from '../../data/buildings.js';

/**
 * Structure placement search for AI players.
 */
export class PlacementFinder {
  /** @param {import('../World.js').World} world @param {number} player */
  constructor(world, player) {
    this.world = world;
    this.player = player;
  }

  /** Free margin of one tile around the footprint (walls excepted) keeps lanes open. */
  hasMargin(tx, ty, w, h) {
    const map = this.world.map;
    for (let y = ty - 1; y <= ty + h; y++) {
      for (let x = tx - 1; x <= tx + w; x++) {
        if (!map.inBounds(x, y)) continue;
        const id = map.buildingAt[map.idx(x, y)];
        if (id === 0) continue;
        const b = this.world.getEntity(id);
        if (b && !b.def.wall) return false;
      }
    }
    return true;
  }

  /** Direction (radians) from the base towards the closest hostile base. */
  frontAngle(cx, cy) {
    const world = this.world;
    let best = null;
    let bestD = Infinity;
    for (const p of world.players) {
      if (p.defeated || !world.areEnemies(this.player, p.index)) continue;
      const c = world.baseCenter(p.index);
      const d = Math.hypot(c.x - cx, c.y - cy);
      if (d < bestD) {
        bestD = d;
        best = c;
      }
    }
    if (!best) return Math.atan2(world.map.h / 2 - cy, world.map.w / 2 - cx);
    return Math.atan2(best.y - cy, best.x - cx);
  }

  /** @returns {{tx:number,ty:number}|null} */
  find(type) {
    const world = this.world;
    const def = BUILDINGS[type];
    const [w, h] = def.size;
    const c = world.baseCenter(this.player);
    if (def.wall) return this.findWallSpot(c);
    const front = this.frontAngle(c.x, c.y);
    const defensive = !!def.weapon;
    let best = null;
    let bestScore = Infinity;
    for (let r = defensive ? 4 : 2; r <= 13; r++) {
      const steps = Math.max(8, Math.round(r * 6.3));
      for (let k = 0; k < steps; k++) {
        const a = (k / steps) * Math.PI * 2;
        const tx = Math.round(c.x + Math.cos(a) * r - w / 2);
        const ty = Math.round(c.y + Math.sin(a) * r - h / 2);
        if (!world.canPlace(this.player, type, tx, ty)) continue;
        if (!defensive && !this.hasMargin(tx, ty, w, h)) continue;
        if (!this.exitsFree(def, tx, ty)) continue;
        let score = r;
        if (defensive) {
          const da = Math.abs(Math.atan2(Math.sin(a - front), Math.cos(a - front)));
          score = Math.abs(r - 6) + da * 4;
        } else if (def.dock) {
          score += this.resourceDistance(tx + w / 2, ty + h / 2) * 0.6;
        }
        if (score < bestScore) {
          bestScore = score;
          best = { tx, ty };
        }
      }
      if (best && !defensive && r > 4 && bestScore < r - 1) break;
    }
    return best;
  }

  exitsFree(def, tx, ty) {
    const map = this.world.map;
    const spot = def.exit || def.dock;
    if (!spot) return true;
    const x = tx + spot[0];
    const y = ty + spot[1];
    if (!map.inBounds(x, y)) return false;
    const i = map.idx(x, y);
    return map.buildingAt[i] === 0 && map.isPassable(i, 'track');
  }

  resourceDistance(x, y) {
    const map = this.world.map;
    let best = 30;
    const R = 14;
    for (let ty = Math.max(0, Math.floor(y - R)); ty < Math.min(map.h, y + R); ty++) {
      for (let tx = Math.max(0, Math.floor(x - R)); tx < Math.min(map.w, x + R); tx++) {
        if (map.resource[ty * map.w + tx] === 0) continue;
        const d = Math.hypot(tx - x, ty - y);
        if (d < best) best = d;
      }
    }
    return best;
  }

  findWallSpot(c) {
    const world = this.world;
    const front = this.frontAngle(c.x, c.y);
    const fx = Math.round(Math.cos(front));
    const fy = Math.round(Math.sin(front));
    for (const t of world.buildings) {
      if (t.dead || t.owner !== this.player || !t.def.weapon) continue;
      const spots = [[t.tx + fx, t.ty + fy], [t.tx + fx - fy, t.ty + fy + fx], [t.tx + fx + fy, t.ty + fy - fx]];
      for (const [x, y] of spots) {
        if (world.canPlace(this.player, 'wall', x, y)) return { tx: x, ty: y };
      }
    }
    return null;
  }
}
