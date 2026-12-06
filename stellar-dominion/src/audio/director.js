// SoundDirector: translates simulation events (CONTRACT §3) into positional sound
// effects, announcer lines and adaptive music intensity. All dependencies are injected
// so the mapping can be unit-tested without Web Audio.

import { WEAPONS } from '../data/weapons.js';
import { UNITS } from '../data/units.js';
import { EVENT, CATEGORY, MESSAGE_KIND } from '../data/protocol.js';
const EXPLOSION_BY_SIZE = ['explosion_small', 'explosion_small', 'explosion_medium', 'explosion_large', 'explosion_large'];

const FIRE_WINDOW_SEC = 0.1;
const FIRE_MAX_PER_WINDOW = 5;
const COMBAT_HOLD_SEC = 9;
const CALM_INTENSITY = 0.35;
const COMBAT_INTENSITY = 1;

/** Centre (tiles) of a building event's footprint {tx, ty, w, h}. */
const footprintCenter = (e) => [e.tx + e.w / 2, e.ty + e.h / 2];

/** Hearing ranges in tiles beyond the edge of the view. */
const RANGE = Object.freeze({ small: 6, medium: 12, large: 26 });

/**
 * Event handlers keyed by sim event type (EVENT in data/protocol.js). Adding a new event = adding one entry.
 * @type {Record<string, (d: Ear, e: object) => void>}
 */
const HANDLERS = {
  [EVENT.WEAPON_FIRED](d, e) {
    const sound = WEAPONS[e.weapon]?.sound;
    if (!sound || !d.isAudible(e.x, e.y, RANGE.medium) || !d.takeFireSlot()) return;
    if (d.playAt(sound, e.x, e.y, RANGE.medium)) d.noteCombat();
  },
  [EVENT.WEAPON_IMPACTED](d, e) {
    if (e.warhead === 'bullet') d.playAt('impact_small', e.x, e.y, RANGE.small);
    else d.playAt(e.splash >= 1 ? 'explosion_medium' : 'explosion_small', e.x, e.y, RANGE.medium, 0.6);
  },
  [EVENT.EXPLODED](d, e) {
    const size = Math.max(1, Math.min(4, e.size | 0));
    d.playAt(EXPLOSION_BY_SIZE[size], e.x, e.y, size >= 3 ? RANGE.large : RANGE.medium);
  },
  [EVENT.UNIT_DIED](d, e) {
    if (UNITS[e.entityType]?.move === 'foot') d.playAt('unit_death_infantry', e.x, e.y, RANGE.small);
    if (d.isMine(e.owner)) d.say('unit_lost');
  },
  [EVENT.BUILDING_DESTROYED](d, e) {
    d.playAt('building_collapse', ...footprintCenter(e), RANGE.large);
    if (d.isMine(e.owner)) d.say('building_lost');
    else if (d.isMine(e.killerOwner)) d.say('enemy_structure_destroyed');
  },
  [EVENT.BUILDING_PLACED](d, e) {
    if (d.isMine(e.owner)) d.playAt('build_place', ...footprintCenter(e), RANGE.medium);
  },
  [EVENT.BUILDING_COMPLETED](d, e) {
    if (d.isMine(e.owner)) d.playUi('construct_tick');
  },
  [EVENT.PRODUCTION_STARTED](d, e) {
    if (d.isMine(e.owner)) d.say(e.category === CATEGORY.STRUCTURE ? 'building' : 'training');
  },
  [EVENT.PRODUCTION_COMPLETED](d, e) {
    if (!d.isMine(e.owner)) return;
    if (e.category === CATEGORY.STRUCTURE) {
      d.playUi('ready');
      d.say('construction_complete');
    } else {
      d.say('unit_ready');
    }
  },
  [EVENT.INSUFFICIENT_FUNDS](d, e) {
    if (!d.isMine(e.owner)) return;
    d.playUi('error');
    d.say('insufficient_funds');
  },
  [EVENT.UNDER_ATTACK](d, e) {
    if (!d.isMine(e.owner)) return;
    d.noteCombat();
    if (e.isHarvester) d.say('harvester_under_attack');
    else if (e.targetKind === 'building') { d.playUi('alarm'); d.say('base_under_attack'); }
  },
  [EVENT.LOW_POWER](d, e) {
    if (!d.isMine(e.owner)) return;
    d.playUi('power_down');
    d.say('low_power');
  },
  [EVENT.SILOS_NEEDED](d, e) {
    if (d.isMine(e.owner)) d.say('silos_needed');
  },
  [EVENT.HARVEST_UNLOADED](d, e) {
    if (d.isMine(e.owner)) d.playAt('credits', e.x, e.y, RANGE.small, 0.8);
  },
  [EVENT.DEPLOYED](d, e) {
    d.playAt('deploy', e.x, e.y, RANGE.medium);
  },
  [EVENT.DEPLOY_FAILED](d, e) {
    if (!d.isMine(e.owner)) return;
    d.playUi('error');
    d.say('cannot_place');
  },
  [EVENT.SOLD](d, e) {
    if (d.isMine(e.owner)) d.playAt('sell', ...footprintCenter(e), RANGE.medium);
  },
  [EVENT.CAPTURED](d, e) {
    if (d.isMine(e.owner)) { d.playUi('capture'); d.say('building_captured'); }
    else if (d.isMine(e.previousOwner)) d.say('building_lost');
  },
  [EVENT.BEAST_SURFACED](d, e) {
    d.playAt('beast_roar', e.x, e.y, RANGE.large);
    if (d.isAudible(e.x, e.y, RANGE.large)) d.say('beast_sighted');
  },
  [EVENT.BEAST_ATE](d, e) {
    d.playAt('beast_rumble', e.x, e.y, RANGE.large);
    if (d.isMine(e.victimOwner)) d.say('unit_lost');
  },
  [EVENT.DROPSHIP_ARRIVED](d, e) {
    d.playAt('dropship_engine', e.x, e.y, RANGE.large);
    if (d.isMine(e.owner)) d.say('landing');
  },
  [EVENT.DROPSHIP_LANDED](d, e) {
    d.playAt('dropship_land', e.x, e.y, RANGE.large);
  },
  [EVENT.DROPSHIP_DEPARTED](d, e) {
    if (d.isMine(e.owner)) d.playUi('dropship_engine', 0.5);
  },
  [EVENT.REINFORCEMENTS_ARRIVED](d, e) {
    if (d.isMine(e.owner)) d.say('reinforcements');
  },
  [EVENT.MESSAGE_POSTED](d, e) {
    const warning = e.kind === MESSAGE_KIND.WARNING;
    d.playUi(warning ? 'alarm' : 'typing', warning ? 0.6 : 1);
  },
  [EVENT.OBJECTIVE_COMPLETED](d) {
    d.playUi('ready');
  },
  [EVENT.MISSION_WON](d) {
    d.music?.play('victory', { fade: 0.8 });
    d.say('mission_accomplished');
  },
  [EVENT.MISSION_LOST](d) {
    d.music?.play('defeat', { fade: 0.8 });
    d.say('mission_failed');
  },
};

/**
 * Handler toolkit (private to this module): listener geometry, positional playback,
 * announcer, fire-rate limiting and combat tracking. Units: tiles.
 */
class Ear {
  constructor({ sfx, voice, music, player, getViewTiles, now }) {
    this.player = player;
    this.sfx = sfx;
    this.voice = voice;
    this.music = music;
    this.getViewTiles = getViewTiles;
    this.now = now;
    this.fireTimes = [];
    this.lastCombat = -Infinity;
  }

  isMine(owner) {
    return owner !== undefined && owner === this.player;
  }

  /** Distance (tiles) from a point to the visible rectangle; 0 when on screen. */
  distanceToView(x, y, l) {
    const dx = Math.max(l.x - x, 0, x - (l.x + l.w));
    const dy = Math.max(l.y - y, 0, y - (l.y + l.h));
    return Math.hypot(dx, dy);
  }

  isAudible(x, y, range) {
    return this.distanceToView(x, y, this.getViewTiles()) <= range;
  }

  /** Positional effect. Returns false when culled. */
  playAt(name, x, y, range, volume = 1) {
    const l = this.getViewTiles();
    const dist = this.distanceToView(x, y, l);
    if (dist > range) return false;
    const falloff = Math.pow(1 - dist / range, 1.6);
    const pan = Math.max(-1, Math.min(1, (x - (l.x + l.w / 2)) / (l.w / 2 + 4))) * 0.75;
    return this.sfx.play(name, { volume: volume * (0.15 + 0.85 * falloff), pan });
  }

  /** Non-positional interface/announcement effect. */
  playUi(name, volume = 1) {
    return this.sfx.play(name, { volume });
  }

  say(key) {
    return this.voice.say(key);
  }

  takeFireSlot() {
    const t = this.now();
    while (this.fireTimes.length && t - this.fireTimes[0] > FIRE_WINDOW_SEC) this.fireTimes.shift();
    if (this.fireTimes.length >= FIRE_MAX_PER_WINDOW) return false;
    this.fireTimes.push(t);
    return true;
  }

  noteCombat() {
    this.lastCombat = this.now();
  }
}

/** Maps sim events to sound. Public surface: handleEvent, handleEvents, update. */
export class SoundDirector {
  /**
   * @param {object} deps
   * @param {{play: (name:string, opts?:object) => boolean}} deps.sfx
   * @param {{say: (key:string) => boolean}} deps.voice
   * @param {{play: Function, setIntensity: Function}} [deps.music]
   * @param {number} deps.player the listening player (announcer lines only for its events)
   * @param {() => {x:number, y:number, w:number, h:number}} deps.getViewTiles camera view in TILE units
   * @param {() => number} deps.now  clock in seconds
   * @param {boolean} [deps.adaptiveMusic] raise music intensity during nearby combat
   */
  constructor({ sfx, voice, music = null, player, getViewTiles, now, adaptiveMusic = true }) {
    const ear = new Ear({ sfx, voice, music, player, getViewTiles, now });
    let intensityTarget = null;

    /**
     * Feed one simulation event. Unknown event types are ignored.
     * @param {import('../data/protocol.js').SimEvent} event
     */
    this.handleEvent = (event) => {
      const handler = HANDLERS[event?.type];
      if (handler) handler(ear, event);
    };
    /** Feed a batch of events (e.g. the result of world.drainEvents()). */
    this.handleEvents = (events) => {
      for (const e of events) this.handleEvent(e);
    };
    /** Call once per frame: drives adaptive music intensity. */
    this.update = () => {
      if (!adaptiveMusic || !music) return;
      const target = now() - ear.lastCombat < COMBAT_HOLD_SEC ? COMBAT_INTENSITY : CALM_INTENSITY;
      if (target !== intensityTarget) {
        intensityTarget = target;
        music.setIntensity(target);
      }
    };
    Object.freeze(this);
  }
}

/** Factory matching CONTRACT §5. */
export function createSoundDirector(deps) {
  return new SoundDirector(deps);
}
