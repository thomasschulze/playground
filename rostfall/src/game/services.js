import { BASES } from '../data/items.js';
import { makeItem, randomGear, addToInventory, tierFor } from './loot.js';
import { recalcPlayer } from './stats.js';
import { removeStatus } from './status.js';

const CONSUMABLES = ['nanogel', 'pflaster', 'konserve', 'antivirus', 'adrenalin', 'emp_granate', 'brandsatz'];

export const buyPrice = (it) => Math.max(1, Math.round(it.value * 1.9 * (it.stack ? 1 : 1)));
export const sellPrice = (it) => Math.max(1, Math.round(it.value * 0.45));
export const upgradeCost = (it) => Math.round((20 + (it.value || 20) * 0.4) * Math.pow(1.7, it.plus || 0));
export const MAX_PLUS = 5;
export const healCost = (p) => (p.level <= 3 ? 0 : 4 + p.level * 3);

/** Alle Dienste der Lager-NPCs. Arbeitet auf dem Game-Objekt, ohne DOM. */
export class Services {
  constructor(game) { this.g = game; }

  stock() {
    const g = this.g;
    if (!g.shop) {
      const tier = tierFor(g.player.level + 1);
      const items = CONSUMABLES.map((id) => makeItem(id, { rng: g.rng, qty: 99 }));
      for (const it of items) it.infinite = true;
      const gear = [];
      for (let i = 0; i < 8; i++) { const it = randomGear(g.rng, tier); if (it) gear.push(it); }
      g.shop = { consumables: items, gear };
    }
    return g.shop;
  }
  buy(uid) {
    const g = this.g, p = g.player, s = this.stock();
    const it = [...s.consumables, ...s.gear].find((i) => i.uid === uid);
    if (!it) return false;
    const price = buyPrice(it);
    if (p.gold < price) { g.log('Zu wenig Schrauben. Schorsch: „Ich akzeptiere auch Dankbarkeit. Aber nur theoretisch."', 'warn'); g.emit('sfx', 'deny'); return false; }
    const fresh = it.infinite ? makeItem(it.base, { rng: g.rng, qty: 1 }) : it;
    if (!addToInventory(p.inventory, fresh)) { g.log('Rucksack voll.', 'warn'); return false; }
    p.gold -= price;
    if (!it.infinite) s.gear = s.gear.filter((i) => i !== it);
    g.emit('sfx', 'coin'); g.log(`Gekauft: ${fresh.name} (−${price})`, 'loot');
    g.quests.refresh();
    g.emit('ui:update', {});
    return true;
  }
  sell(uid, qty = 1) {
    const g = this.g, p = g.player, it = g.findItem(uid);
    if (!it) return false;
    if (it.cat === 'quest') { g.log('Questgegenstände verkauft man nicht. Schorsch: „Leider."', 'warn'); return false; }
    const n = Math.max(1, Math.min(qty, it.qty || 1));
    const price = sellPrice(it) * n;
    p.gold += price;
    it.qty = (it.qty || 1) - n;
    if (it.qty <= 0) p.inventory = p.inventory.filter((i) => i !== it);
    g.emit('sfx', 'coin'); g.log(`Verkauft: ${it.name}${n > 1 ? ' ×' + n : ''} (+${price})`, 'loot');
    g.quests.refresh();
    g.emit('ui:update', {});
    return true;
  }
  upgrade(slot) {
    const g = this.g, p = g.player, it = p.equipment[slot];
    if (!it || !(it.dmg || it.armor)) return false;
    if ((it.plus || 0) >= MAX_PLUS) { g.log('Dr. Lötzinn: „Mehr geht nicht. Physik hat Grenzen. Meine Geduld auch."', 'warn'); return false; }
    const c = upgradeCost(it);
    if (p.gold < c) { g.log('Nicht genug Schrauben.', 'warn'); g.emit('sfx', 'deny'); return false; }
    p.gold -= c; it.plus = (it.plus || 0) + 1;
    it.name = it.name.replace(/ \+\d$/, '') + ` +${it.plus}`;
    recalcPlayer(p);
    g.emit('sfx', 'equip'); g.log(`${it.name} aufgerüstet.`, 'loot');
    g.emit('ui:update', {});
    return true;
  }
  heal() {
    const g = this.g, p = g.player, c = healCost(p);
    if (p.hp >= p.maxHp && !p.statuses.length) { g.log('Doc Kleber: „Du bist gesund. Verdächtig gesund."', 'info'); return false; }
    if (p.gold < c) { g.log('Doc Kleber: „Ohne Schrauben nur Pflaster. Bunte."', 'warn'); return false; }
    p.gold -= c;
    g.heal(p, p.maxHp);
    p.statuses = []; p.shield = 0;
    g.emit('fx', { name: 'heal', x: p.x, y: p.y });
    g.emit('sfx', 'drink'); g.log(`Doc Kleber klebt dich zusammen${c ? ` (−${c})` : ''}. LP voll.`, 'heal');
    g.emit('ui:update', {});
    return true;
  }
  rest() {
    const g = this.g, p = g.player;
    p.hp = p.maxHp; p.statuses = []; p.shield = 0; p.cooldowns = {};
    g.emit('sfx', 'drink');
    g.log('Du schläfst auf der Pritsche. Die Maschinen träumen nicht – du auch nicht. Spielstand gesichert.', 'heal');
    g.emit('ui:update', {});
    g.emit('save', {});
    return true;
  }
}
