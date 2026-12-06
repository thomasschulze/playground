import { QUESTS, NPCS } from '../data/quests.js';
import { BASES } from '../data/items.js';
import { makeItem, addToInventory, randomGear, tierFor } from './loot.js';

/** Quest-Fortschritt. status: 'active' | 'ready' (alle Ziele erfüllt) | 'done' (abgegeben). */
export class QuestLog {
  constructor(game) { this.game = game; this.state = {}; }
  get(id) { return this.state[id]; }
  /** Status wird aus dem Fortschritt abgeleitet (active/ready), nie veraltet. */
  status(id) {
    const st = this.state[id];
    if (!st) return 'none';
    if (st.status === 'done') return 'done';
    return QUESTS[id].objectives.every((o, i) => this.progressOf(id)[i] >= o.count) ? 'ready' : 'active';
  }
  available(id) {
    const q = QUESTS[id];
    if (this.state[id]) return false;
    if (q.needs && this.status(q.needs) !== 'done') return false;
    return true;
  }
  accept(id) {
    if (!this.available(id)) return false;
    this.state[id] = { status: 'active', progress: QUESTS[id].objectives.map(() => 0) };
    this.game.log(`Neue Aufgabe: ${QUESTS[id].title}`, 'quest');
    this.game.emit('sfx', 'quest');
    this.refresh();
    return true;
  }
  count(obj) {
    if (obj.type === 'collect') return this.game.player.inventory.filter((i) => i.base === obj.item).reduce((s, i) => s + i.qty, 0);
    return null;
  }
  progressOf(id) {
    const q = QUESTS[id], st = this.state[id];
    if (st.status === 'done') return q.objectives.map((o) => o.count);
    return q.objectives.map((o, i) => Math.min(o.count, o.type === 'collect' ? this.count(o) : st.progress[i]));
  }
  refresh() {
    for (const [id, st] of Object.entries(this.state)) {
      if (st.status === 'done') continue;
      const q = QUESTS[id];
      const pr = this.progressOf(id);
      const complete = q.objectives.every((o, i) => pr[i] >= o.count);
      if (complete && st.status === 'active') { st.status = 'ready'; this.game.log(`Aufgabe erfüllt: ${q.title} – melde dich bei ${NPCS[q.giver].name}.`, 'quest'); this.game.emit('sfx', 'quest'); }
      else if (!complete && st.status === 'ready') st.status = 'active';
    }
    this.game.emit('ui:update', {});
  }
  onKill(actor) {
    for (const [id, st] of Object.entries(this.state)) {
      if (st.status !== 'active') continue;
      QUESTS[id].objectives.forEach((o, i) => { if ((o.type === 'kill' || o.type === 'boss') && o.target === actor.tpl) st.progress[i]++; });
    }
    this.refresh();
  }
  turnIn(id) {
    const q = QUESTS[id], st = this.state[id], g = this.game, p = g.player;
    if (!st || this.status(id) !== 'ready') return false;
    for (const o of q.objectives) if (o.type === 'collect') {
      let need = o.count;
      for (const it of [...p.inventory]) if (it.base === o.item && need > 0) { const t = Math.min(need, it.qty); it.qty -= t; need -= t; if (it.qty <= 0) p.inventory = p.inventory.filter((i) => i !== it); }
    }
    const r = q.reward;
    st.status = 'done';
    if (r.gold) { p.gold += r.gold; g.log(`+${r.gold} Schrauben`, 'loot'); }
    const give = (it) => { if (addToInventory(p.inventory, it)) return; g.dropAt(p.x, p.y, it); g.log(`Rucksack voll – ${it.name} liegt zu deinen Füßen.`, 'warn'); };
    if (r.item) give(makeItem(r.item, { rng: g.rng, qty: r.qty || 1 }));
    if (r.gear) { const it = randomGear(g.rng, tierFor(p.level + 1), { slot: r.gear.slot, minRarity: r.gear.rarity }); if (it) { give(it); g.log(`Belohnung: ${it.name}`, 'loot'); } }
    g.log(`Aufgabe abgeschlossen: ${q.title}`, 'quest');
    g.emit('sfx', 'quest');
    if (r.xp) g.gainXp(r.xp);
    this.refresh();
    return true;
  }
  serialize() { return this.state; }
  load(s) { this.state = s || {}; }
}
