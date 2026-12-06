import { esc, itemIcon, itemTip, rarityOf } from './format.js';
import { NPCS, QUESTS } from '../data/quests.js';
import { buyPrice, sellPrice, upgradeCost, healCost, MAX_PLUS } from '../game/services.js';
import { SLOT_NAMES } from '../data/items.js';
import { SLOTS } from '../game/stats.js';

// Begrüßungen der NPCs – bewusst bissig. Zufällig gewählt.
const GREET = {
  brandt: ['„Wegtreten? Nein. Erst zuhören. Dann wegtreten.“', '„Noch am Leben? Die Wettquote war schlechter.“', '„Neues vom Frontabschnitt? Ich nehme auch Gerüchte. Und Kaffee.“'],
  loetzinn: ['„Fass nichts an. Außer es ist dein Geld.“', '„Ich habe heute erst zwei Dinge explodieren lassen. Ein Rekord an Zurückhaltung.“', '„Schweißen heilt alles. Fast. Meistens. Gelegentlich.“'],
  doc: ['„Nicht bewegen. Ich habe noch nie jemanden mit Absicht verloren.“', '„Dir fehlt nichts. Außer Vernunft. Dafür gibt es keine Salbe.“', '„Der Nächste, bitte. Und bitte blutet in die Eimer.“'],
  schorsch: ['„Alles Qualitätsware. Qualität im Sinne von: Es ist noch da.“', '„Kauf, was du brauchst. Verkauf, was du hast. Frag nicht, woher es kommt.“', '„Preise sind Verhandlungssache. Meine Verhandlungsbereitschaft ist es nicht.“'],
  heinz: ['„Schlafplatz oder Suppe? Die Suppe ist wach, der Schlafplatz nicht.“', '„Hier trinkt niemand. Aber ich schenke gern ein. Wasser. Gefiltert. Zweimal.“', '„Neues aus der Welt? Nein? Dann halt Eintopf.“'],
  toastbot: ['„Guten Tag. Ich röste. Also bin ich. Ungefähr.“', '„Ich habe heute 0 Scheiben geröstet. Es war ein guter Tag.“'],
};
const pick = (a) => a[Math.floor(Math.random() * a.length)];

/** Gesprächsfenster für alle NPCs: Quests plus Dienst (Handel, Schmied, Heiler, Wirt). */
export class Dialogs {
  constructor(ctx) {
    this.c = ctx; this.npcId = null; this.tab = 'buy'; this.greet = '';
    ctx.game.bus.on('dialog', (e) => this.open(e.npc));
  }
  open(npcId) {
    this.npcId = npcId; this.tab = 'buy'; this.greet = pick(GREET[npcId] || ['…']); this.note = '';
    const win = this.c.modal.open('dialog', '', { cls: 'wide dlg' });
    win.onclick = (e) => this.onClick(e);
    this.c.audio.play('click');
    this.render();
  }
  get win() { return this.c.modal.root.firstElementChild; }
  render() {
    if (this.c.modal.id !== 'dialog') return;
    const { game: g, tip } = this.c, npc = NPCS[this.npcId], p = g.player;
    tip.clear();
    const quests = Object.entries(QUESTS).filter(([, q]) => q.giver === this.npcId);
    let qhtml = '';
    for (const [id, q] of quests) {
      const st = g.quests.status(id);
      if (st === 'ready') qhtml += `<div class="quest ready"><h3>${esc(q.title)} <em>fertig</em></h3><p class="say">${esc(q.done)}</p><button class="btn gold" data-turnin="${id}">Belohnung abholen</button> <span class="reward">${this.rewardText(q.reward)}</span></div>`;
      else if (st === 'active') qhtml += `<div class="quest active"><h3>${esc(q.title)} <em>aktiv</em></h3><p>${esc(q.desc)}</p><ul>${q.objectives.map((o, i) => `<li>${esc(o.label)}: <b>${g.quests.progressOf(id)[i]}/${o.count}</b></li>`).join('')}</ul></div>`;
      else if (g.quests.available(id)) {
        if (q.minLevel && p.level < q.minLevel) qhtml += `<div class="quest locked"><h3>${esc(q.title)} <em>ab Stufe ${q.minLevel}</em></h3><p class="muted">Komm wieder, wenn du ein bisschen mehr Schrott hinter dir hast.</p></div>`;
        else qhtml += `<div class="quest new"><h3>${esc(q.title)} <em>neu</em></h3><p class="say">${esc(q.intro)}</p><p>${esc(q.desc)}</p><button class="btn" data-accept="${id}">Annehmen</button> <span class="reward">${this.rewardText(q.reward)}</span></div>`;
      }
    }
    let service = '';
    switch (npc.role) {
      case 'shop': service = this.shopHtml(); break;
      case 'smith': service = this.smithHtml(); break;
      case 'healer': service = this.healerHtml(); break;
      case 'inn': service = this.innHtml(); break;
    }
    this.win.innerHTML = `
      <header><h2 style="color:${npc.color}">${esc(npc.name)}</h2><button class="x" data-close>✕</button></header>
      <div class="dlg-body"><p class="greet">${esc(this.greet)}</p>${this.note ? `<p class="note">${esc(this.note)}</p>` : ''}${qhtml}${service}</div>
      <footer><span class="gold"><span class="coin"></span> ${p.gold} Schrauben</span></footer>`;
  }
  rewardText(r) { return [r.gold ? `${r.gold} Schrauben` : '', r.xp ? `${r.xp} EP` : '', r.gear ? 'Ausrüstung' : '', r.item ? `${r.qty || 1}× Material` : ''].filter(Boolean).join(' · '); }

  shopHtml() {
    const { game: g, services: sv, tip } = this.c, p = g.player;
    const tabs = `<div class="tabs"><button class="${this.tab === 'buy' ? 'on' : ''}" data-tab="buy">Kaufen</button><button class="${this.tab === 'sell' ? 'on' : ''}" data-tab="sell">Verkaufen</button></div>`;
    let rows;
    if (this.tab === 'buy') {
      const s = sv.stock();
      rows = [...s.consumables, ...s.gear].map((it) => `<div class="row ${p.gold < buyPrice(it) ? 'poor' : ''}" data-buy="${it.uid}" ${tip.attr(itemTip(it, it.slot ? p.equipment[it.slot] : null, buyPrice(it)))}>${itemIcon(it, 32)}<span class="nm" style="color:${rarityOf(it).color}">${esc(it.name)}</span><b>${buyPrice(it)}</b></div>`).join('');
    } else {
      rows = p.inventory.filter((it) => it.cat !== 'quest').map((it) => `<div class="row" data-sell="${it.uid}" ${tip.attr(itemTip(it, null, sellPrice(it)))}>${itemIcon(it, 32)}<span class="nm" style="color:${rarityOf(it).color}">${esc(it.name)}${it.qty > 1 ? ` ×${it.qty}` : ''}</span><b>${sellPrice(it)}</b></div>`).join('') || '<p class="muted">Nichts zu verkaufen. Außer Würde, aber die nimmt Schorsch nicht.</p>';
    }
    return `<div class="svc">${tabs}<div class="list">${rows}</div><p class="hint">${this.tab === 'sell' ? 'Klick verkauft einen Stapel-Eintrag (Shift: alle).' : 'Klick kauft den Gegenstand.'}</p></div>`;
  }
  smithHtml() {
    const { game: g, tip } = this.c, p = g.player;
    const rows = SLOTS.filter((s) => p.equipment[s] && (p.equipment[s].dmg || p.equipment[s].armor)).map((s) => {
      const it = p.equipment[s], max = (it.plus || 0) >= MAX_PLUS, c = upgradeCost(it);
      return `<div class="row ${!max && p.gold < c ? 'poor' : ''}" data-upg="${s}" ${tip.attr(itemTip(it))}>${itemIcon(it, 32)}<span class="nm" style="color:${rarityOf(it).color}">${esc(it.name)}</span><b>${max ? 'Max.' : `+1 für ${c}`}</b></div>`;
    }).join('') || '<p class="muted">Du trägst nichts Aufrüstbares. Lötzinn: „Nackt schweiße ich nicht.“</p>';
    return `<div class="svc"><h3>Aufrüsten (+1 Schaden bzw. Rüstung)</h3><div class="list">${rows}</div></div>`;
  }
  healerHtml() {
    const p = this.c.game.player, c = healCost(p);
    return `<div class="svc"><h3>Behandlung</h3><p>${c ? `Kostet ${c} Schrauben.` : 'Für Anfänger kostenlos (bis Stufe 3). Danach nicht mehr – Doc muss auch essen.'}</p><button class="btn gold" data-heal>Zusammenflicken</button></div>`;
  }
  innHtml() {
    return `<div class="svc"><h3>Pritsche &amp; Gästebuch</h3><p>Volle LP, Abklingzeiten zurückgesetzt, Spielstand gesichert.</p><button class="btn gold" data-rest>Schlafen &amp; Speichern</button> <button class="btn" data-export>Spielstand als Code zeigen</button><div id="exportbox"></div></div>`;
  }

  onClick(e) {
    const { game: g, services: sv } = this.c, t = e.target;
    const d = (k) => t.closest(`[data-${k}]`)?.dataset[k];
    if (t.closest('[data-close]')) return this.c.modal.close();
    if (d('tab')) { this.tab = d('tab'); return this.render(); }
    if (d('accept')) { g.quests.accept(d('accept')); this.note = ''; return this.render(); }
    if (d('turnin')) { g.quests.turnIn(d('turnin')); return this.render(); }
    if (d('buy')) { sv.buy(d('buy')); return this.render(); }
    if (d('sell')) { const it = g.findItem(d('sell')); sv.sell(d('sell'), e.shiftKey ? it?.qty || 1 : 1); return this.render(); }
    if (d('upg')) { sv.upgrade(d('upg')); return this.render(); }
    if (t.closest('[data-heal]')) { sv.heal(); return this.render(); }
    if (t.closest('[data-rest]')) { sv.rest(); this.note = 'Du fühlst dich erholt. Der Spielstand ist gesichert.'; return this.render(); }
    if (t.closest('[data-export]')) { const code = this.c.store.exportCode(); this.win.querySelector('#exportbox').innerHTML = `<textarea readonly>${code}</textarea><p class="hint">Kopiere den Code und bewahre ihn sicher auf – im Menü (Esc) kannst du ihn wieder einlesen.</p>`; this.win.querySelector('textarea').select(); }
  }
}
