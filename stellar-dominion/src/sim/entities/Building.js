import { BUILDINGS } from '../../data/buildings.js';
import { WEAPONS } from '../../data/weapons.js';

/** Structure entity (read-model fields per CONTRACT.md). */
export class Building {
  /**
   * @param {number} id @param {string} type @param {number} owner
   * @param {number} tx top-left tile @param {number} ty
   */
  constructor(id, type, owner, tx, ty) {
    const def = BUILDINGS[type];
    if (!def) throw new Error(`Unknown building type: ${type}`);
    this.id = id;
    this.type = type;
    this.owner = owner;
    this.kind = 'building';
    this.tx = tx;
    this.ty = ty;
    this.w = def.size[0];
    this.h = def.size[1];
    this.hp = def.hp;
    this.maxHp = def.hp;
    this.buildProgress = 0;
    this.turretFacing = Math.PI / 2;
    this.fireFlash = 0;
    this.producing = false;
    this.powered = true;
    this.repairing = false;
    this.docked = null;

    // internal
    this.def = def;
    this.weapon = def.weapon ? WEAPONS[def.weapon] : null;
    this.armor = 'building';
    this.dead = false;
    this.targetId = 0;
    this.cooldown = 0;
    this.burstLeft = 0;
    this.burstTimer = 0;
    this.scanTimer = 0;
    this.kills = 0;
    this.rank = 0;
  }

  get complete() {
    return this.buildProgress >= 1;
  }

  get x() {
    return this.tx + this.w / 2;
  }

  get y() {
    return this.ty + this.h / 2;
  }

  get targetable() {
    return !this.dead;
  }

  /** Iterates all footprint tile indices. */
  *tiles(mapW) {
    for (let y = this.ty; y < this.ty + this.h; y++) {
      for (let x = this.tx; x < this.tx + this.w; x++) yield y * mapW + x;
    }
  }
}
