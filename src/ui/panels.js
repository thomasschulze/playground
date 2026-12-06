import { $, $$ } from './dom.js';
import { esc, itemIcon, itemTip, rarityOf, iconURL, MOD_NAMES } from './format.js';
import { SLOTS } from '../game/stats.js';
import { SLOT_NAMES, BASES } from '../data/items.js';
import { CLASSES, STAT_NAMES, STAT_HINTS, xpForLevel } from '../data/classes.js';
import { SKILLS } from '../data/skills.js';
import { QUESTS, NPCS } from '../data/quests.js';
import { ENEMIES } from '../data/enemies.js';

import { INV_CAP as CAP } from '../game/loot.js';
const SLOT_GLYPH = { weapon: '⚔', offhand: '◐', head: '◓', body: '▣', feet: '▾', ring: '○', amulet: '◇' };

/** Fenster: Rucksack/Ausrüstung, Charakter, Aufgaben. */
export class Panels {
  constructor(ctx) { this.c = ctx; }
  open(id) { const m = this.c.modal; if (m.id === id) return m.close(); ({ inventory: () => this.inventory(), character: () => this.character(), quests: () => this.quests() })[id](); }

  // ------------------------------------------------------------ Rucksack
  inventory() {
    const win = this.c.modal.open('inventory', '', { cls: 'wide' });
    this.renderInventory(win);
    this.bindInventory(win);
    this.c.audio.play('click');
  }
  renderInventory(win) {
    const { game: g, tip } = this.c, p = g.player;
    tip.clear();
    const eq = SLOTS.map((s) => {
      const it = p.equipment[s];
      const t = it ? tip.attr(itemTip(it)) : tip.attr(`<div class="tt-name">${SLOT_NAMES[s]}</div><div class="tt-desc">Leer</div>`);
      return `<div class="eqs${it ? ' has' : ''}" data-slot="${s}" ${t} style="${it ? `border-color:${rarityOf(it).color}` : ''}">${it ? itemIcon(it, 40) : `<span class="glyph">${SLOT_GLYPH[s]}</span>`}<label>${SLOT_NAMES[s]}</label></div>`;
    }).join('');
    const cells = [];
    for (let i = 0; i < CAP; i++) {
      const it = p.inventory[i];
      if (!it) { cells.push('<div class="cell"></div>'); continue; }
      const cmp = it.slot ? p.equipment[it.slot] : null;
      cells.push(`<div class="cell has" data-uid="${it.uid}" ${tip.attr(itemTip(it, cmp) + `<div class="tt-hint">${it.slot ? 'Klick: ausrüsten' : BASES[it.base].use?.throw ? 'Klick: werfen' : BASES[it.base].use ? 'Klick: benutzen' : ''} · Rechtsklick: ablegen</div>`)} style="border-color:${rarityOf(it).color}">${itemIcon(it, 40)}${it.qty > 1 ? `<i>${it.qty}</i>` : ''}</div>`);
    }
    const s = p.totals;
    win.innerHTML = `
      <header><h2>Rucksack &amp; Ausrüstung</h2><button class="x" data-close>✕</button></header>
      <div class="inv-body">
        <section class="eq"><div class="eq-grid">${eq}</div>
          <div class="sumstats">
            <div><span>Lebenspunkte</span><b>${Math.ceil(p.hp)}/${p.maxHp}</b></div>
            <div><span>Rüstung</span><b>${p.armor}</b></div>
            <div><span>Schaden</span><b>${p.dmg[0].toFixed(0)}–${p.dmg[1].toFixed(0)}</b></div>
            <div><span>Treffer</span><b>${p.acc} %</b></div>
            <div><span>Ausweichen</span><b>${p.dodge} %</b></div>
            <div><span>Krit.</span><b>${p.crit} %</b></div>
          </div>
          <div class="gold"><span class="coin"></span> ${p.gold} Schrauben</div>
        </section>
        <section class="bag"><div class="grid">${cells.join('')}</div><div class="foot">${p.inventory.length}/${CAP} Plätze · Klick benutzt oder rüstet aus · Rechtsklick legt ab</div></section>
      </div>`;
  }
  bindInventory(win) {
    win.onclick = (e) => {
      if (e.target.closest('[data-close]')) return this.c.modal.close();
      const slot = e.target.closest('[data-slot]');
      if (slot) { this.c.game.unequip(slot.dataset.slot); this.renderInventory(win); return; }
      const cell = e.target.closest('[data-uid]');
      if (!cell) return;
      const g = this.c.game, it = g.findItem(cell.dataset.uid); if (!it) return;
      if (BASES[it.base].use?.throw) { this.c.modal.close(); this.c.input.beginThrow(it); return; }
      g.useItem(it.uid);
      if (this.c.modal.id === 'inventory') this.renderInventory(win);
    };
    win.oncontextmenu = (e) => { const cell = e.target.closest('[data-uid]'); if (!cell) return; e.preventDefault(); const it = this.c.game.findItem(cell.dataset.uid); if (it?.cat === 'quest') { this.c.game.log('Questgegenstände behältst du besser.', 'warn'); return; } this.c.game.dropItem(cell.dataset.uid); this.renderInventory(win); };
  }

  // ------------------------------------------------------------ Charakter
  character() {
    const win = this.c.modal.open('character', '', { cls: 'wide' });
    this.renderCharacter(win);
    win.onclick = (e) => {
      if (e.target.closest('[data-close]')) return this.c.modal.close();
      const b = e.target.closest('[data-stat]'); if (b && this.c.game.spendPoint(b.dataset.stat)) { this.c.audio.play('click'); this.renderCharacter(win); }
    };
    this.c.audio.play('click');
  }
  renderCharacter(win) {
    const { game: g, tip } = this.c, p = g.player, cls = CLASSES[p.classId];
    tip.clear();
    const attrs = ['str', 'agi', 'int', 'vit'].map((k) => `<div class="attr" ${tip.attr(`<div class="tt-name">${STAT_NAMES[k]}</div><div class="tt-desc">${STAT_HINTS[k]}</div>`)}><span>${STAT_NAMES[k]}</span><b>${p.totals[k]}</b>${p.points > 0 ? `<button data-stat="${k}">+</button>` : '<i></i>'}</div>`).join('');
    const skills = cls.skills.map((id) => {
      const d = SKILLS[id], locked = p.level < d.level;
      return `<div class="skrow${locked ? ' locked' : ''}"><img src="${iconURL(d.icon, 'skill')}" alt=""><div><b>${d.name}</b> <small>${locked ? `ab Stufe ${d.level}` : `Abklingzeit ${d.cd}`}</small><p>${d.desc}</p></div></div>`;
    }).join('');
    const kills = Object.entries(p.kills).sort((a, b) => b[1] - a[1]).slice(0, 8).map(([k, n]) => `<span>${esc(ENEMIES[k]?.name || k)} <b>${n}</b></span>`).join('') || '<span class="muted">Noch nichts erlegt.</span>';
    win.innerHTML = `
      <header><h2>${esc(p.name)} <small>Stufe ${p.level} ${cls.name} · ${cls.title}</small></h2><button class="x" data-close>✕</button></header>
      <div class="char-body">
        <section><p class="blurb">${cls.blurb}</p>
          <div class="xpline">EP ${p.xp} / ${p.level >= 20 ? '–' : xpForLevel(p.level)}</div>
          <h3>Attribute ${p.points ? `<em class="pts">${p.points} Punkte frei</em>` : ''}</h3><div class="attrs">${attrs}</div>
          <h3>Werte</h3>
          <div class="sumstats two"><div><span>Lebenspunkte</span><b>${p.maxHp}</b></div><div><span>Rüstung</span><b>${p.armor}</b></div><div><span>Waffenschaden</span><b>${p.dmg[0].toFixed(0)}–${p.dmg[1].toFixed(0)}</b></div><div><span>Hack-Schaden</span><b>${p.spell[0].toFixed(0)}–${p.spell[1].toFixed(0)}</b></div><div><span>Trefferwert</span><b>${p.acc}</b></div><div><span>Ausweichen</span><b>${p.dodge}</b></div><div><span>Krit. Chance</span><b>${p.crit} %</b></div><div><span>Reichweite</span><b>${p.range}</b></div></div>
          <h3>Erlegt (${g.stats.kills})</h3><div class="kills">${kills}</div>
        </section>
        <section><h3>Fertigkeiten</h3>${skills}</section>
      </div>`;
  }

  // ------------------------------------------------------------ Aufgaben
  quests() {
    const win = this.c.modal.open('quests', '', {});
    const { game: g } = this.c, ql = g.quests;
    const rows = Object.entries(QUESTS).filter(([id]) => ql.get(id)).map(([id, q]) => {
      const st = { status: ql.status(id) }, pr = ql.progressOf(id);
      const obj = q.objectives.map((o, i) => `<li class="${pr[i] >= o.count ? 'ok' : ''}">${esc(o.label)}: <b>${pr[i]}/${o.count}</b></li>`).join('');
      const s = st.status === 'done' ? 'erledigt' : st.status === 'ready' ? 'abgeben' : 'aktiv';
      return { st: st.status, html: `<div class="quest ${st.status}"><h3>${esc(q.title)} <em>${s}</em></h3><p>${esc(q.desc)}</p><ul>${obj}</ul>${st.status === 'ready' ? '<p class="hint">Bereit zur Abgabe bei ' + esc(NPCS[q.giver].name) + '.</p>' : ''}</div>` };
    }).sort((a, b) => ['ready', 'active', 'done'].indexOf(a.st) - ['ready', 'active', 'done'].indexOf(b.st));
    win.innerHTML = `<header><h2>Aufgaben</h2><button class="x" data-close>✕</button></header><div class="quest-body">${rows.map((r) => r.html).join('') || '<p class="muted">Keine Aufgaben. Sprich mit Kommandantin Brandt im Lager – sie hat immer Arbeit und selten Kaffee.</p>'}</div>`;
    win.onclick = (e) => { if (e.target.closest('[data-close]')) this.c.modal.close(); };
  }
}
