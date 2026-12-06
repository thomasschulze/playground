import { BASES, RARITY, AFFIXES, RELIC_NAMES } from '../data/items.js';
import { nextUid } from './actor.js';

const slotCat = (b) => (b.cat === 'trinket' ? 'trinket' : b.cat);

/** Erzeugt eine Gegenstandsinstanz. tier ≈ Tiefe/Stufe; rarity optional erzwingen. */
export function makeItem(baseId, { rng, rarity = 0, qty = 1, tier = 1 } = {}) {
  const b = BASES[baseId];
  const it = { uid: nextUid(), base: baseId, name: b.name, cat: b.cat, slot: b.slot, icon: b.icon, rarity: 0, qty, value: b.value, desc: b.desc };
  if (b.stack) { it.stack = b.stack; return it; }
  if (b.cat === 'junk' || b.cat === 'quest') return it;
  // Ausrüstung
  it.rarity = rarity;
  it.mods = { ...(b.mods || {}) };
  if (b.dmg) it.dmg = [...b.dmg];
  if (b.armor) it.armor = b.armor;
  for (const k of ['acc', 'dodge', 'crit']) if (b[k]) it.mods[k] = (it.mods[k] || 0) + b[k];
  if (b.range) it.range = b.range;
  if (b.element) it.element = b.element;
  if (rarity > 0 && rng) {
    const r = RARITY[rarity];
    const scale = 1 + Math.max(0, tier - 1) * 0.25;
    if (it.dmg) it.dmg = it.dmg.map((v) => Math.round(v * r.mult));
    if (it.armor) it.armor = Math.round(it.armor * r.mult);
    const pool = AFFIXES.filter((a) => a.slots.includes(b.slot) && (a.min || 0) <= rarity);
    const picked = [];
    for (let i = 0; i < r.affixes && pool.length; i++) {
      const a = pool.splice(rng.int(0, pool.length - 1), 1)[0];
      picked.push(a);
      for (const [k, v] of Object.entries(a.mods)) {
        const val = Math.max(1, Math.round(v * scale));
        if (k === 'armor') it.armor = (it.armor || 0) + val;
        else it.mods[k] = (it.mods[k] || 0) + val;
      }
    }
    if (picked.length) it.name = `${picked[0].prefix}-${b.name}`;
    if (rarity >= 4) it.name += ` ${rng.pick(RELIC_NAMES[slotCat(b)] || RELIC_NAMES.trinket)}`;
    it.value = Math.round(b.value * (1 + rarity * 0.9));
  }
  it.plus = 0;
  return it;
}

/** Wählt eine Basis passend zur Tiefe. */
export function randomBase(rng, tier, filter) {
  const bump = rng.chance(0.12) ? 1 : 0;
  for (let lo = Math.max(1, tier - 1); lo >= 1; lo--) {
    const list = Object.entries(BASES).filter(([, b]) => b.tier <= tier + bump && b.tier >= lo && filter(b));
    if (list.length) return rng.pick(list)[0];
  }
  return null;
}
/** Gegenstandsstufe aus Gebietsstufe: 1-2 → 1, 3-5 → 2, 6-8 → 3, 9+ → 4. */
export const tierFor = (areaLevel) => Math.min(4, Math.max(1, Math.ceil((areaLevel - 0.5) / 2.6)));
export function rollRarity(rng, tier, bonus = 0) {
  const r = rng.next() - bonus * 0.02;
  const t = 0.012 * tier;
  if (r < 0.01 + t * 0.4) return 4;
  if (r < 0.05 + t) return 3;
  if (r < 0.18 + t * 2) return 2;
  if (r < 0.42 + t * 2) return 1;
  return 0;
}
export function randomGear(rng, tier, { slot, minRarity = 0, bonus = 0 } = {}) {
  const id = randomBase(rng, tier, (b) => b.slot && (!slot || b.slot === slot));
  if (!id) return null;
  return makeItem(id, { rng, rarity: Math.max(minRarity, rollRarity(rng, tier, bonus)), tier });
}

/** Beute-Tabelle: tier = Tiefe/Stufe des Ortes. */
export function rollLoot(rng, tier, { robot = false, boost = 1, gearChance = 0.12, boss = false } = {}) {
  const out = [];
  if (boss) {
    out.push(randomGear(rng, tier + 1, { minRarity: 2 }));
    out.push(randomGear(rng, tier + 1, { minRarity: 2, bonus: 4 }));
    out.push(makeItem('nanogel', { rng, qty: rng.int(1, 3) }));
    return out.filter(Boolean);
  }
  if (rng.chance(gearChance * boost)) out.push(randomGear(rng, tier));
  const r = rng.next();
  if (robot) {
    if (r < 0.5) out.push(makeItem('schrott', { rng, qty: rng.int(1, 3) }));
    else if (r < 0.75) out.push(makeItem('platine', { rng }));
    else if (r < 0.87 && tier >= 1) out.push(makeItem('prozessor', { rng }));
    else if (r < 0.93) out.push(makeItem('emp_granate', { rng }));
  } else {
    if (r < 0.28) out.push(makeItem('konserve', { rng }));
    else if (r < 0.46) out.push(makeItem('pflaster', { rng }));
    else if (r < 0.56) out.push(makeItem('nanogel', { rng }));
    else if (r < 0.64) out.push(makeItem('antivirus', { rng }));
    else if (r < 0.70) out.push(makeItem('brandsatz', { rng }));
    else if (r < 0.74) out.push(makeItem('adrenalin', { rng }));
    else if (r < 0.9) out.push(makeItem('schrott', { rng }));
  }
  return out.filter(Boolean);
}

/** Stack-Handling im Inventar; liefert true wenn aufgenommen. */
export const INV_CAP = 32;
export function addToInventory(inv, item, cap = INV_CAP) {
  if (item.stack) {
    const ex = inv.find((i) => i.base === item.base && i.qty < item.stack);
    if (ex) {
      const free = ex.stack - ex.qty, move = Math.min(free, item.qty);
      ex.qty += move; item.qty -= move;
      if (item.qty <= 0) return true;
    }
  }
  if (inv.length >= cap) return false;
  inv.push(item);
  return true;
}
export const itemTier = (it) => BASES[it.base]?.tier || 1;
