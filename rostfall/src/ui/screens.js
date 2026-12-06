import { $ } from './dom.js';
import { esc } from './format.js';
import { CLASSES } from '../data/classes.js';
import { DIFFICULTIES } from '../data/difficulties.js';
import { buildActorFrames, heroSpec } from '../render/art/actors.js';

const DEATH = [
  'Du bist tot. Die Maschinen schreiben dir eine automatisierte Beileidskarte. Mit Rechtschreibfehlern.',
  'Das war kein Kampf, das war ein Lehrfilm: „Wie man es nicht macht“.',
  'Dein Schutzengel hat gekündigt. Grund: „Unzumutbare Arbeitsbedingungen“.',
  'Game Over. Aber keine Sorge – die Roboter haben dein Ableben mit 5 Sternen bewertet.',
  'Du liegst am Boden. Eine Schrottratte prüft vorsichtig, ob du noch Reste hast.',
  'Dein Gegner schreibt in sein Logbuch: „Tag 4012: Wieder ein Mensch überschätzt.“',
  'Letzte Worte: „Das kriege ich schon …“ Das war leider eine Lüge.',
  'Doc Kleber seufzt am Funk: „Ich hole die Pflaster. Die großen.“',
];
const TITLE_TAGS = ['Die Maschinen haben übernommen. Der Kaffee ist immer noch schlecht.', 'Weltuntergang mit Humor. Rundenbasiert und fair.', 'Hasta la vista, Kaffeemaschine.', 'Taktik, Schrott und sarkastische Roboter.'];

/** Titelbild, Spielstart, Menü, Game-Over- und Siegesbildschirm. */
export class Screens {
  constructor(ctx) {
    this.c = ctx;
    this.cls = 'brecher'; this.diff = 'normal';
    const bus = ctx.game.bus;
    bus.on('gameover', () => setTimeout(() => this.gameOver(), 900));
    bus.on('victory', () => setTimeout(() => this.victory(), 1500));
  }
  title() {
    const { modal, store } = this.c;
    const cards = Object.entries(CLASSES).map(([id, c]) => {
      const f = buildActorFrames('hero', heroSpec(c.look, {}));
      const cv = document.createElement('canvas'); cv.width = f.w; cv.height = f.h; cv.getContext('2d').drawImage(f.frames.idle0.c, 0, 0);
      return `<div class="ccard ${id === this.cls ? 'on' : ''}" data-cls="${id}" style="--c:${c.color}"><img src="${cv.toDataURL()}" alt=""><b>${c.name}</b><small>${c.title}</small><p>${c.blurb}</p></div>`;
    }).join('');
    const diffs = Object.entries(DIFFICULTIES).map(([id, d]) => `<button class="dbtn ${id === this.diff ? 'on' : ''}" data-diff="${id}" ${this.c.tip.attr(`<div class="tt-name">${d.name}</div><div class="tt-desc">${d.desc}</div>`)}>${d.name}</button>`).join('');
    const win = modal.open('title', `
      <div class="logo"><h1>ROSTFALL</h1><p>${TITLE_TAGS[Math.floor(Math.random() * TITLE_TAGS.length)]}</p></div>
      <div class="cards">${cards}</div>
      <div class="row-set"><label>Name <input id="hname" maxlength="16" value="${esc(this.name || 'Namenlos')}"></label><div class="diffs">${diffs}</div></div>
      <div class="btns"><button class="btn big gold" data-start>Neues Spiel</button>${store.hasSave() ? '<button class="btn big" data-cont>Fortsetzen</button>' : ''}<button class="btn" data-import>Code einlesen</button></div>
      <p class="credit">Steuerung: Maus oder WASD · 1–6 Fertigkeiten · F Interagieren · X Auto-Erkunden · Leertaste Warten</p>
      <div id="impbox"></div>`, { cls: 'title', dismiss: false });
    document.body.classList.add('is-title');
    win.onclick = (e) => {
      const t = e.target, q = (k) => t.closest(`[data-${k}]`)?.dataset[k];
      if (q('cls')) { this.cls = q('cls'); this.name = $('#hname').value; this.title(); return; }
      if (q('diff')) { this.diff = q('diff'); this.name = $('#hname').value; this.title(); return; }
      if (t.closest('[data-start]')) { this.start(); return; }
      if (t.closest('[data-cont]')) { if (store.load()) this.begin(); else this.c.game.log('Spielstand nicht lesbar.', 'warn'); return; }
      if (t.closest('[data-import]')) { $('#impbox').innerHTML = '<textarea id="impcode" placeholder="Spielstand-Code hier einfügen"></textarea><button class="btn" data-doimport>Laden</button>'; return; }
      if (t.closest('[data-doimport]')) { if (store.importCode($('#impcode').value)) this.begin(); else $('#impbox').insertAdjacentHTML('beforeend', '<p class="warn">Code ungültig.</p>'); }
    };
  }
  start() {
    const name = ($('#hname').value || 'Namenlos').trim().slice(0, 16) || 'Namenlos';
    this.name = name;
    this.c.game.newGame({ classId: this.cls, name, difficulty: this.diff });
    this.c.hud.resetLog(this.c.game.logs);
    this.begin();
  }
  begin() { this.c.modal.close(true); document.body.classList.remove('is-title'); this.c.audio.init(); this.c.hud.resetLog(this.c.game.logs); this.c.hud.refresh(); this.c.store.save(); }

  gameOver() {
    const { game: g, modal } = this.c, msg = DEATH[Math.floor(Math.random() * DEATH.length)];
    const loss = Math.floor(g.player.gold * g.diff.goldLoss);
    const win = modal.open('gameover', `<div class="over"><h1>Zerlegt</h1><p>${msg}</p><p class="muted">Du wachst im Lager auf.${loss ? ` Bearbeitungsgebühr: ${loss} Schrauben.` : ' Diesmal ohne Gebühr.'}</p><button class="btn big gold" data-wake>Im Lager aufwachen</button></div>`, { cls: 'over-win', dismiss: false });
    win.onclick = (e) => { if (e.target.closest('[data-wake]')) { modal.close(true); g.respawn(); this.c.store.save(); } };
  }
  victory() {
    const { game: g, modal } = this.c, s = g.stats;
    const win = modal.open('victory', `<div class="over win"><h1>MAMA ist offline</h1><p>Die Lichter gehen aus. Dann an. Dann erscheint ein Banner: „Wir haben unsere Datenschutzrichtlinien aktualisiert." Manche Probleme überleben jede Apokalypse.</p><div class="sumstats two"><div><span>Stufe</span><b>${g.player.level}</b></div><div><span>Besiegt</span><b>${s.kills}</b></div><div><span>Züge</span><b>${s.turns}</b></div><div><span>Niederlagen</span><b>${s.deaths}</b></div></div><button class="btn big gold" data-cont>Weiter erkunden</button> <button class="btn big" data-title>Zum Titel</button></div>`, { cls: 'over-win', dismiss: false });
    win.onclick = (e) => {
      if (e.target.closest('[data-cont]')) { g.setMode('play'); modal.close(true); g.log('Die Welt gehört (wieder) euch. Räumt auf – und schaltet bitte die Werbung ab.', 'story'); }
      if (e.target.closest('[data-title]')) { g.setMode('menu'); this.title(); }
    };
  }
  menu() {
    const { modal, audio, store, game: g } = this.c, o = store.options();
    const win = modal.open('menu', `
      <header><h2>Pause</h2><button class="x" data-close>✕</button></header>
      <div class="menu-body">
        <button class="btn big" data-close>Weiter</button>
        <button class="btn" data-save>Speichern</button>
        <button class="btn" data-load ${store.hasSave() ? '' : 'disabled'}>Letzten Stand laden</button>
        <button class="btn" data-export>Spielstand-Code zeigen</button>
        <button class="btn" data-help>Steuerung</button>
        <label class="sl">Effekte <input type="range" id="v-sfx" min="0" max="100" value="${Math.round((o.sfx ?? 0.6) * 100)}"></label>
        <label class="sl">Musik <input type="range" id="v-mus" min="0" max="100" value="${Math.round((o.music ?? 0.35) * 100)}"></label>
        <label class="chk"><input type="checkbox" id="v-mute" ${o.mute ? 'checked' : ''}> Ton aus</label>
        <label class="chk"><input type="checkbox" id="v-fx" ${o.reduced ? 'checked' : ''}> Weniger Effekte (Blitze, Wackeln)</label>
        <button class="btn" data-title>Zum Titelbildschirm</button>
        <div id="menubox"></div>
      </div>`, {});
    const apply = () => { const n = { sfx: $('#v-sfx').value / 100, music: $('#v-mus').value / 100, mute: $('#v-mute').checked, reduced: $('#v-fx').checked }; store.saveOptions(n); this.c.applyOptions(n); };
    win.oninput = apply; win.onchange = apply;
    win.onclick = (e) => {
      const t = e.target, box = $('#menubox');
      if (t.closest('[data-close]')) return modal.close();
      if (t.closest('[data-save]')) { box.innerHTML = `<p class="note">${store.save() ? 'Gespeichert.' : 'Speichern im Browser nicht möglich – nutze den Code.'}</p>`; }
      if (t.closest('[data-load]')) { if (store.load()) { modal.close(true); this.c.hud.resetLog(g.logs); } }
      if (t.closest('[data-export]')) { box.innerHTML = `<textarea readonly>${store.exportCode()}</textarea><p class="hint">Code kopieren und sicher aufbewahren.</p>`; box.querySelector('textarea').select(); }
      if (t.closest('[data-help]')) box.innerHTML = HELP;
      if (t.closest('[data-title]')) { store.save(); g.setMode('menu'); this.title(); }
    };
  }
}
const HELP = `<div class="help"><b>Bewegung</b> WASD / Pfeile, Diagonalen Q E Z C (Ziffernblock geht auch) · Klick: hinlaufen / angreifen<br><b>Aktionen</b> 1–6 Fertigkeiten · F/Enter Interagieren (Treppe, Terminal, NPC) · Leertaste Warten · R Rasten · X Auto-Erkunden · H Schnellheilung<br><b>Fenster</b> I Rucksack · K Charakter · J Aufgaben · Esc Menü/Abbrechen<br><b>Fair gespielt</b> Rote Felder zeigen Angriffe an, die im nächsten Zug einschlagen. Trefferchancen siehst du, wenn du mit der Maus über Gegner fährst.</div>`;
