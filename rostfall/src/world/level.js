import { TILE_DEFS, PROP_DEFS, T } from '../data/tiles.js';
import { hash2 } from '../core/rng.js';

/** Eine Karte inkl. Gelände, Props, Akteuren, Bodenobjekten und Lichtern. Keine Darstellung, kein DOM. */
export class Level {
  constructor({ id, name, biome, w, h, depth = 0, seed = 1 }) {
    Object.assign(this, { id, name, biome, w, h, depth, seed });
    this.tiles = new Uint8Array(w * h);
    this.variant = new Uint8Array(w * h);
    for (let i = 0; i < this.variant.length; i++) this.variant[i] = Math.floor(hash2(i % w, (i / w) | 0, seed) * 256);
    this.explored = new Uint8Array(w * h);
    this.visible = new Uint8Array(w * h);
    this.props = [];
    this.actors = [];
    this.items = []; // Bodenobjekte {x,y,item}
    this.lights = []; // {x,y,r,color,intensity,flicker}
    this.spawn = { x: 1, y: 1 };
    this.stairs = {};
    this.zones = []; // {x,y,w,h,name}
    this.nextId = 1;
  }
  isVisible(x, y) { return this.inBounds(x, y) && !!this.visible[y * this.w + x]; }
  isExplored(x, y) { return this.inBounds(x, y) && !!this.explored[y * this.w + x]; }
  inBounds(x, y) { return x >= 0 && y >= 0 && x < this.w && y < this.h; }
  idx(x, y) { return y * this.w + x; }
  tileAt(x, y) { return this.inBounds(x, y) ? this.tiles[y * this.w + x] : T.VOID; }
  setTile(x, y, t) { if (this.inBounds(x, y)) this.tiles[y * this.w + x] = t; }
  defAt(x, y) { return TILE_DEFS[this.tileAt(x, y)]; }
  propAt(x, y) { for (const p of this.props) if (p.x === x && p.y === y && !p.dead && PROP_DEFS[p.type].blocks) return p; return null; }
  propsAt(x, y) { return this.props.filter((p) => p.x === x && p.y === y && !p.dead); }
  actorAt(x, y) { for (const a of this.actors) if (a.x === x && a.y === y && a.hp > 0) return a; return null; }
  itemsAt(x, y) { return this.items.filter((i) => i.x === x && i.y === y); }
  isWall(x, y) { return !!this.defAt(x, y).wall; }
  /** Terrain + Props, ohne Akteure. */
  isWalkable(x, y) { return this.inBounds(x, y) && this.defAt(x, y).walk && !this.propAt(x, y); }
  isOpaque(x, y) {
    if (!this.inBounds(x, y)) return true;
    if (this.defAt(x, y).opaque) return true;
    for (const p of this.props) if (p.x === x && p.y === y && !p.dead && PROP_DEFS[p.type].opaque) return true;
    return false;
  }
  isFree(x, y) { return this.isWalkable(x, y) && !this.actorAt(x, y); }
  addProp(type, x, y, data = {}) {
    const p = { id: this.nextId++, type, x, y, ...data };
    this.props.push(p);
    return p;
  }
  addLight(x, y, r, color, intensity = 1, flicker = 0, extra = {}) {
    const l = { x, y, r, color, intensity, flicker, ...extra };
    this.lights.push(l);
    return l;
  }
  addActor(a) { a.id = a.id ?? this.nextId++; this.actors.push(a); return a; }
  removeActor(a) { this.actors = this.actors.filter((o) => o !== a); }
  zoneAt(x, y) { for (const z of this.zones) if (x >= z.x && y >= z.y && x < z.x + z.w && y < z.y + z.h) return z; return null; }

  serialize() {
    return {
      id: this.id, name: this.name, biome: this.biome, w: this.w, h: this.h, depth: this.depth, seed: this.seed,
      tiles: Array.from(this.tiles), explored: Array.from(this.explored),
      props: this.props.filter((p) => !p.dead), items: this.items, lights: this.lights,
      spawn: this.spawn, stairs: this.stairs, zones: this.zones, nextId: this.nextId, meta: this.meta,
      areaLevel: this.areaLevel, floorName: this.floorName,
    };
  }
  static deserialize(d) {
    const l = new Level(d);
    l.tiles = Uint8Array.from(d.tiles);
    l.explored = Uint8Array.from(d.explored);
    l.props = d.props; l.items = d.items; l.lights = d.lights;
    l.spawn = d.spawn; l.stairs = d.stairs; l.zones = d.zones; l.nextId = d.nextId; l.meta = d.meta;
    return l;
  }
}
