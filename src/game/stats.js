import { CLASSES } from '../data/classes.js';
import { BASES } from '../data/items.js';

export const SLOTS = ['weapon', 'offhand', 'head', 'body', 'feet', 'ring', 'amulet'];

/** Summe der Ausrüstungsboni. */
export function gearMods(p) {
  const m = { str: 0, agi: 0, int: 0, vit: 0, armor: 0, hp: 0, acc: 0, dodge: 0, crit: 0, dmg: 0 };
  for (const slot of SLOTS) {
    const it = p.equipment[slot];
    if (!it) continue;
    if (it.slot !== 'weapon' && it.armor) m.armor += it.armor + (it.plus || 0);
    for (const [k, v] of Object.entries(it.mods || {})) m[k] = (m[k] || 0) + v;
  }
  return m;
}

/** Berechnet abgeleitete Werte des Spielers neu. */
export function recalcPlayer(p) {
  const g = gearMods(p);
  const s = {};
  for (const k of ['str', 'agi', 'int', 'vit']) s[k] = Math.floor(p.base[k]) + g[k];
  p.totals = s;
  const w = p.equipment.weapon;
  const cat = w ? w.cat : 'melee';
  const wd = w ? w.dmg : [2, 3];
  const plus = w ? (w.plus || 0) * 1.0 : 0;
  const scale = cat === 'melee' ? s.str * 0.6 : cat === 'ranged' ? s.agi * 0.6 : s.int * 0.8;
  p.dmg = [Math.round((wd[0] + plus + scale + g.dmg) * 10) / 10, Math.round((wd[1] + plus + scale + g.dmg) * 10) / 10];
  p.range = w ? (w.range || 1) : 1;
  p.weaponCat = cat;
  p.element = w?.element || (cat === 'focus' ? 'elektro' : 'physisch');
  const oldMax = p.maxHp || 1;
  p.maxHp = Math.round(34 + s.vit * 6 + p.level * 4 + g.hp);
  if (p.hp > 0) p.hp = Math.min(p.maxHp, p.hp + Math.max(0, p.maxHp - oldMax));
  p.armor = Math.round(g.armor + s.vit * 0.3);
  p.acc = Math.round(78 + s.agi * 1.1 + g.acc);
  p.dodge = Math.round(s.agi * 0.9 + g.dodge);
  p.crit = Math.round((4 + s.agi * 0.5 + g.crit) * 10) / 10;
  p.spell = [Math.round((3 + s.int * 0.9 + p.level * 0.5 + g.dmg) * 0.85 * 10) / 10, Math.round((3 + s.int * 0.9 + p.level * 0.5 + g.dmg) * 1.15 * 10) / 10];
  return p;
}

export const classLook = (p) => CLASSES[p.classId].look;
export const weaponBase = (p) => (p.equipment.weapon ? BASES[p.equipment.weapon.base] : null);
