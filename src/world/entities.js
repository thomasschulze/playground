import { ENEMIES } from '../data/enemies.js';
import { CLASSES } from '../data/classes.js';

/** Basisklasse für alles, was handelt: Spieler, Gegner, NPCs. Nur Daten – serialisierbar. */
export class Actor {
  constructor(o = {}) {
    Object.assign(this, {
      kind: 'enemy', name: '?', x: 0, y: 0, hp: 10, maxHp: 10, level: 1, speed: 100, energy: 0,
      armor: 0, acc: 75, dodge: 0, crit: 5, dmg: [1, 2], range: 1, element: 'physisch', robot: false,
      statuses: [], cooldowns: {}, shield: 0, facing: 1, sprite: 'raider',
    }, o);
  }
  get alive() { return this.hp > 0; }
  hasStatus(id) { return this.statuses.some((s) => s.id === id); }
  getStatus(id) { return this.statuses.find((s) => s.id === id); }
}

export class Player extends Actor {
  constructor(o = {}) {
    super({ kind: 'player', speed: 100, ...o });
    this.classId = o.classId || 'brecher';
    this.xp = o.xp ?? 0;
    this.points = o.points ?? 0; // freie Attributspunkte
    this.base = o.base || { ...CLASSES[this.classId].stats };
    this.equipment = o.equipment || {};
    this.inventory = o.inventory || [];
    this.gold = o.gold ?? 0;
    this.kills = o.kills || {};
  }
}

let uid = 1;
export const nextUid = () => `${Date.now().toString(36)}${(uid++).toString(36)}`;

/** Baut einen Gegner aus einer Vorlage, skaliert nach Stufe. */
export function makeEnemy(tplId, level, x, y, rng, opts = {}) {
  const t = ENEMIES[tplId];
  const s = 1 + (level - 1) * 0.11;
  const hp = Math.round(t.hp * s);
  const a = new Actor({
    kind: 'enemy', tpl: tplId, name: t.name, sprite: t.sprite, x, y, level,
    hp, maxHp: hp, speed: t.speed, energy: rng ? rng.int(0, 99) : 0,
    armor: Math.round(t.armor + (level - 1) * 0.5), acc: t.acc + (level - 1) * 0.8, dodge: t.dodge,
    dmg: [Math.max(1, Math.round(t.dmg[0] * s)), Math.max(2, Math.round(t.dmg[1] * s))],
    range: t.range || 1, robot: !!t.robot, flying: !!t.flying, boss: !!t.boss, big: !!t.big,
    element: t.element || 'physisch',
    state: opts.state || 'idle', lastKnown: null, lost: 0, pending: null, home: { x, y }, aiCd: 0, minions: 0,
    facing: rng && rng.chance(0.5) ? 1 : -1,
  });
  if (!opts.state && t.sleepy && rng && rng.chance(t.sleepy)) a.state = 'sleep';
  return a;
}

export function makeNpc(id, def, x, y) {
  return new Actor({ kind: 'npc', npc: id, name: def.name, sprite: def.sprite, x, y, hp: 999, maxHp: 999, speed: 0, color: def.color });
}
