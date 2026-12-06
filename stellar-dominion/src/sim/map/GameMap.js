import { TERRAIN_INFO, Terrain } from '../../data/terrain.js';

/**
 * Tile map: terrain, resources and occupancy grids.
 * Public read-model fields (see CONTRACT.md): w, h, biome, seed, terrain, resource,
 * resourceVersion, initialResource, springs, decor.
 * Runtime-only grids: unitAt (ground unit id reserving a tile), buildingAt (building id).
 */
export class GameMap {
  /**
   * @param {number} w @param {number} h @param {string} biome @param {number} seed
   */
  constructor(w, h, biome, seed) {
    this.w = w;
    this.h = h;
    this.biome = biome;
    this.seed = seed;
    const n = w * h;
    this.terrain = new Uint8Array(n);
    this.resource = new Uint16Array(n);
    this.initialResource = new Uint16Array(n);
    this.resourceVersion = 0;
    /** @type {{x:number,y:number}[]} */
    this.springs = [];
    /** @type {{kind:string,x:number,y:number,variant:number}[]} */
    this.decor = [];
    /** Start zone centres (tile coords) in mission order: player first, then enemies. */
    this.zones = [];
    this.unitAt = new Int32Array(n);
    this.buildingAt = new Int32Array(n);
    /** Walkable flag per building tile (repair pads). */
    this.walkableBuilding = new Uint8Array(n);
  }

  idx(x, y) {
    return y * this.w + x;
  }

  inBounds(x, y) {
    return x >= 0 && y >= 0 && x < this.w && y < this.h;
  }

  /**
   * Movement speed multiplier of tile i for a movement class (0 = impassable).
   * Takes static terrain and buildings into account, not units.
   * @param {number} i @param {string} moveClass 'foot'|'wheel'|'track'|'beast'|'air'
   */
  speedAt(i, moveClass) {
    if (moveClass === 'air') return 1;
    if (this.buildingAt[i] !== 0 && !this.walkableBuilding[i]) return 0;
    const info = TERRAIN_INFO[this.terrain[i]];
    if (moveClass === 'beast') return info.beast && this.buildingAt[i] === 0 ? 1 : 0;
    return info.speed[moveClass] || 0;
  }

  /** Terrain-only speed (ignores buildings), used for static connectivity. */
  terrainSpeed(i, moveClass) {
    if (moveClass === 'air') return 1;
    const info = TERRAIN_INFO[this.terrain[i]];
    if (moveClass === 'beast') return info.beast ? 1 : 0;
    return info.speed[moveClass] || 0;
  }

  isPassable(i, moveClass) {
    return this.speedAt(i, moveClass) > 0;
  }

  isBuildableTerrain(i) {
    return TERRAIN_INFO[this.terrain[i]].buildable && this.resource[i] === 0;
  }

  canHoldResource(i) {
    return TERRAIN_INFO[this.terrain[i]].resource;
  }

  isBeastTerrain(i) {
    return TERRAIN_INFO[this.terrain[i]].beast;
  }

  /** Clamp a float tile coordinate to a valid tile index. */
  tileIndexAt(x, y) {
    const tx = Math.max(0, Math.min(this.w - 1, Math.floor(x)));
    const ty = Math.max(0, Math.min(this.h - 1, Math.floor(y)));
    return ty * this.w + tx;
  }

  /** Centre of tile index i in tile coords. */
  tileCenter(i) {
    return { x: (i % this.w) + 0.5, y: ((i / this.w) | 0) + 0.5 };
  }

  /**
   * Whether a w×h footprint with top-left (tx,ty) lies on free, buildable terrain.
   * @param {{allowUnit?: (unitId:number) => boolean, explored?: Uint8Array}} [opts]
   *        allowUnit: units on the footprint that do not block; explored: fog that must be explored
   */
  footprintFree(tx, ty, w, h, opts = {}) {
    for (let y = ty; y < ty + h; y++) {
      for (let x = tx; x < tx + w; x++) {
        if (!this.inBounds(x, y)) return false;
        const i = this.idx(x, y);
        if (!this.isBuildableTerrain(i) || this.buildingAt[i] !== 0) return false;
        const occ = this.unitAt[i];
        if (occ !== 0 && !(opts.allowUnit && opts.allowUnit(occ))) return false;
        if (opts.explored && !opts.explored[i]) return false;
      }
    }
    return true;
  }

  /** Mark the resource layer as changed. */
  touchResources() {
    this.resourceVersion++;
  }

  isRock(i) {
    return this.terrain[i] === Terrain.ROCK;
  }
}
