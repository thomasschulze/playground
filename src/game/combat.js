import { clamp } from '../core/constants.js';
import { effArmor } from './status.js';

export const hitChance = (att, def, bonus = 0) => clamp(Math.round(att.acc + bonus - def.dodge), 25, 95);

/** Berechnet Schaden (ohne Anwendung). element: physisch | elektro | feuer | gift */
export function rollDamage(rng, att, def, { mult = 1, flat = 0, element = 'physisch', canCrit = true, forceCrit = false, dmg = null } = {}) {
  const [lo, hi] = dmg || att.dmg;
  let d = (rng.int(Math.round(lo * 10), Math.round(hi * 10)) / 10 + flat) * mult;
  let crit = false;
  if (canCrit && (forceCrit || rng.chance(att.crit / 100))) { crit = true; d *= 1.6; }
  if (element === 'elektro' && def.robot) d *= 1.3;
  if (def.hasStatus && def.hasStatus('aufmerksam')) d *= 1.25;
  const armor = effArmor(def);
  const red = element === 'physisch' ? armor / (armor + 50) : element === 'gift' ? 0 : armor / (armor + 120);
  d *= 1 - red;
  return { dmg: Math.max(1, Math.round(d)), crit };
}
