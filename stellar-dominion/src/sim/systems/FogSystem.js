const FOG_INTERVAL_TICKS = 12;

/**
 * Per-player fog of war: `visible` is recomputed every few ticks from the vision of
 * the player's (and allies') units and structures; `explored` accumulates.
 */
export class FogSystem {
  /** @param {import('../World.js').World} world */
  constructor(world) {
    this.world = world;
    this.offsetCache = new Map();
    this.scratch = new Uint8Array(world.map.w * world.map.h);
  }

  update() {
    if (this.world.tick % FOG_INTERVAL_TICKS !== 0) return;
    this.recompute();
  }

  /** Forces an immediate recomputation for all players. */
  recompute() {
    const world = this.world;
    for (const p of world.players) this.computeFor(p);
  }

  offsets(radius) {
    const key = Math.round(radius * 2);
    let list = this.offsetCache.get(key);
    if (list) return list;
    list = [];
    const r = key / 2;
    const R = Math.ceil(r);
    for (let y = -R; y <= R; y++) {
      for (let x = -R; x <= R; x++) if (x * x + y * y <= r * r + 0.5) list.push(x, y);
    }
    this.offsetCache.set(key, list);
    return list;
  }

  computeFor(player) {
    const world = this.world;
    const map = world.map;
    const { w, h } = map;
    const vis = this.scratch;
    vis.fill(0);
    const stamp = (cx, cy, radius) => {
      const offs = this.offsets(radius);
      const fx = Math.floor(cx);
      const fy = Math.floor(cy);
      for (let k = 0; k < offs.length; k += 2) {
        const x = fx + offs[k];
        const y = fy + offs[k + 1];
        if (x >= 0 && y >= 0 && x < w && y < h) vis[y * w + x] = 1;
      }
    };
    for (const u of world.units) {
      if (u.dead || u.owner < 0) continue;
      if (world.players[u.owner].team !== player.team) continue;
      stamp(u.x, u.y, u.def.sight + 0.5);
    }
    for (const b of world.buildings) {
      if (b.dead || b.owner < 0) continue;
      if (world.players[b.owner].team !== player.team) continue;
      stamp(b.x, b.y, b.def.sight + Math.max(b.w, b.h) / 2);
    }
    const fog = player.fog;
    let changed = false;
    for (let i = 0; i < vis.length; i++) {
      if (fog.visible[i] !== vis[i]) {
        fog.visible[i] = vis[i];
        changed = true;
      }
      if (vis[i] && !fog.explored[i]) {
        fog.explored[i] = 1;
        changed = true;
      }
    }
    if (changed) fog.version++;
  }
}
