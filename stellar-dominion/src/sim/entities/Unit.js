import { UNITS } from '../../data/units.js';
import { WEAPONS } from '../../data/weapons.js';

/**
 * Unit entity. Public fields follow the read-model in CONTRACT.md; fields prefixed
 * by a comment "internal" are simulation state that other layers must not rely on.
 */
export class Unit {
  /**
   * @param {number} id @param {string} type @param {number} owner
   * @param {number} x tile coords (centre) @param {number} y
   */
  constructor(id, type, owner, x, y) {
    const def = UNITS[type];
    if (!def) throw new Error(`Unknown unit type: ${type}`);
    this.id = id;
    this.type = type;
    this.owner = owner;
    this.kind = 'unit';
    this.x = x;
    this.y = y;
    this.z = def.move === 'air' ? 1 : 0;
    this.facing = Math.PI / 2;
    this.turretFacing = Math.PI / 2;
    this.hp = def.hp;
    this.maxHp = def.hp;
    this.moving = false;
    this.animTime = 0;
    this.fireFlash = 0;
    this.squad = def.squad;
    this.cargoFill = 0;
    this.harvesting = false;
    this.submerged = false;
    this.state = 'idle';
    this.rank = 0;

    // internal
    this.def = def;
    this.weapon = def.weapon ? WEAPONS[def.weapon] : null;
    this.moveClass = def.move;
    this.armor = def.armor;
    this.dead = false;
    /** Tile index the unit currently occupies (-1 for air/beasts/dropships). */
    this.tile = -1;
    /** Tile index reserved as the next step (-1 when standing at a tile centre). */
    this.nextTile = -1;
    /** @type {null|{type:string, x?:number, y?:number, targetId?:number}} */
    this.order = null;
    /** @type {null|{goal:number, path:number[]|null, idx:number, needsPath:boolean, wait:number, repaths:number, avoid:boolean, airX?:number, airY?:number}} */
    this.nav = null;
    this.targetId = 0;
    this.cooldown = 0;
    this.burstLeft = 0;
    this.burstTimer = 0;
    this.scanTimer = 0;
    this.repathTimer = 0;
    this.kills = 0;
    this.guardX = x;
    this.guardY = y;
    /** Carried resource amount in credits (internal; the read-model exposes cargoFill 0..1). */
    this.cargoAmount = 0;
    /** Harvester state machine (internal). */
    this.harvest = null;
    /** Beast / dropship behaviour state (internal). */
    this.behavior = null;
  }

  get isAir() {
    return this.moveClass === 'air';
  }

  get isVehicle() {
    return this.moveClass === 'wheel' || this.moveClass === 'track';
  }

  get isInfantry() {
    return this.moveClass === 'foot';
  }

  /** Occupies the ground grid (one unit per tile). */
  get occupiesGrid() {
    return this.moveClass === 'foot' || this.moveClass === 'wheel' || this.moveClass === 'track';
  }

  /** Collects resources (HarvestSystem). */
  get isHarvester() {
    return this.def.special === 'harvest';
  }

  /** Driven by its own system (beast, dropship): never selectable or commandable. */
  get isScripted() {
    return this.def.scripted === true;
  }

  get isBeast() {
    return this.def.special === 'beast';
  }

  get isDropship() {
    return this.def.special === 'dropship';
  }

  /** Can be targeted by weapons right now. */
  get targetable() {
    return !this.dead && !this.def.untargetable && !this.submerged;
  }
}
