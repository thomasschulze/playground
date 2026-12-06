import { $, el } from './dom.js';
import { esc, iconURL, itemTip } from './format.js';
import { Minimap } from './minimap.js';
import { SKILLS } from '../data/skills.js';
import { CLASSES, xpForLevel, MAX_LEVEL } from '../data/classes.js';
import { STATUS } from '../data/status.js';
import { BASES } from '../data/items.js';
import { canUseSkill } from '../game/skillbook.js';

const KEYS = ['1', '2', '3', '4', '5', '6'];

/** Dauerhafte Anzeige: Porträt, Balken, Statusicons, Fertigkeitsleiste, Log, Minimap, Gebietsbanner. */
export class Hud {
  constructor(ctx) {
    this.c = ctx;
    this.root = $('#hud');
    this.root.innerHTML = `
      <div id="plate">
        <canvas id="portrait" width="64" height="64"></canvas>
        <div class="pl-body">
          <div class="pl-name"><span><span id="pl-name"></span><span id="pl-lvl"></span></span><span id="pl-gold" title="Schrauben"></span></div>
          <div class="bar hp"><i id="hp-fill"></i><i id="hp-shield"></i><b id="hp-txt"></b></div>
          <div class="bar xp"><i id="xp-fill"></i><b id="xp-txt"></b></div>
          <div id="statuses"></div>
        </div>
      </div>
      <div id="topright">
        <div id="areaname"></div>
        <canvas id="minimap" width="150" height="104"></canvas>
        <div id="menubtns">
          <button data-open="inventory" title="Rucksack (I)">🎒</button><button data-open="character" title="Charakter (K)">★</button><button data-open="quests" title="Aufgaben (J)">❖</button><button data-open="menu" title="Menü (Esc)">☰</button>
        </div>
      </div>
      <div id="log"></div>
      <div id="hotbar"></div>
      <div id="banner"></div>
      <div id="modehint"></div>`;
    this.minimap = new Minimap($('#minimap'));
    this.portrait = $('#portrait').getContext('2d'); this.portrait.imageSmoothingEnabled = false;
    this.lastSkillSig = '';
    const bus = ctx.game.bus;
    bus.on('log', (e) => this.addLog(e));
    bus.on('ui:update', () => this.refresh());
    bus.on('levelchanged', ({ level }) => this.showBanner(level.floorName || level.name, level.name !== (level.floorName || level.name) ? level.name : ''));
    bus.on('levelup', ({ newLevel }) => this.showBanner(`Stufe ${newLevel}`, 'Du hast Attributspunkte zu verteilen (K)'));
    bus.on('bossdown', ({ actor }) => this.showBanner('Gegner besiegt', actor.name));
    $('#menubtns').addEventListener('click', (e) => { const b = e.target.closest('[data-open]'); if (b) ctx.ui.toggle(b.dataset.open); });
  }

  addLog(e) {
    const box = $('#log');
    const d = el(`<div class="ln ${esc(e.cls)}">${esc(e.text)}</div>`, box);
    while (box.children.length > 9) box.firstChild.remove();
    setTimeout(() => d.classList.add('old'), 9000);
    box.scrollTop = box.scrollHeight;
  }
  resetLog(entries) { $('#log').innerHTML = ''; for (const e of entries.slice(-6)) this.addLog(e); }

  showBanner(title, sub = '') {
    const b = $('#banner'); b.innerHTML = `<div class="b1">${esc(title)}</div>${sub ? `<div class="b2">${esc(sub)}</div>` : ''}`;
    b.classList.remove('show'); void b.offsetWidth; b.classList.add('show');
  }
  setHint(text) { const h = $('#modehint'); h.textContent = text || ''; h.style.display = text ? 'block' : 'none'; }

  refresh() {
    const g = this.c.game, p = g.player; if (!p) return;
    $('#pl-name').textContent = p.name; $('#pl-lvl').textContent = ` · Stufe ${p.level} ${CLASSES[p.classId].name}`;
    const hpp = Math.max(0, p.hp / p.maxHp);
    $('#hp-fill').style.width = `${hpp * 100}%`; $('#hp-fill').className = hpp < 0.3 ? 'low' : '';
    $('#hp-shield').style.width = `${Math.min(1, (p.shield || 0) / p.maxHp) * 100}%`;
    $('#hp-txt').textContent = `${Math.ceil(p.hp)} / ${p.maxHp}${p.shield ? ` (+${Math.round(p.shield)})` : ''}`;
    const need = xpForLevel(p.level);
    $('#xp-fill').style.width = p.level >= MAX_LEVEL ? '100%' : `${(p.xp / need) * 100}%`;
    $('#xp-txt').textContent = p.level >= MAX_LEVEL ? 'Maximalstufe' : `${p.xp} / ${need} EP${p.points ? ` · ${p.points} Punkte!` : ''}`;
    $('#pl-gold').innerHTML = `<span class="coin"></span>${p.gold}`;
    $('#statuses').innerHTML = p.statuses.map((s) => { const d = STATUS[s.id]; return `<span class="st ${d.harmful ? 'bad' : 'good'}" ${this.c.tip.attr(`<div class="tt-name" style="color:${d.color}">${d.name}</div><div class="tt-desc">${d.desc}</div><div class="tt-sub">noch ${s.turns} Züge</div>`)}><img src="${iconURL(d.icon, 'skill')}" alt=""><em>${s.turns}</em></span>`; }).join('');
    $('#areaname').textContent = g.level.floorName || g.level.name;
    this.drawPortrait();
    this.drawHotbar();
    this.minimap.draw(g.level, p);
  }
  drawPortrait() {
    const f = this.c.renderer.frames(this.c.game.player).frames.idle0.c;
    const x = this.portrait; x.clearRect(0, 0, 64, 64);
    const s = 2, w = f.width * s, h = f.height * s;
    x.drawImage(f, 0, 0, f.width, f.height, (64 - w) / 2, 64 - h + 6, w, h);
  }
  drawHotbar() {
    const g = this.c.game, p = g.player, cls = CLASSES[p.classId];
    const heal = p.inventory.filter((i) => BASES[i.base].use?.heal).reduce((s, i) => s + i.qty, 0);
    const sig = JSON.stringify([cls.skills.map((id) => [p.cooldowns[id] || 0, canUseSkill(g, id).ok]), p.level, heal, this.c.input?.targeting?.id, p.weaponCat]);
    if (sig === this.lastSkillSig) return; this.lastSkillSig = sig;
    const tip = this.c.tip;
    const slots = cls.skills.map((id, i) => {
      const d = SKILLS[id], cd = p.cooldowns[id] || 0, chk = canUseSkill(g, id), locked = p.level < d.level;
      const t = `<div class="tt-name">${d.name}</div><div class="tt-sub">${locked ? `Ab Stufe ${d.level}` : cd ? `Lädt: ${cd} Züge` : `Abklingzeit ${d.cd} Züge`}${d.range && d.range !== 1 ? ` · Reichweite ${d.range === 'weapon' ? 'Waffe' : d.range}` : ''}</div><div class="tt-desc">${d.desc}</div>${!chk.ok && !locked && !cd ? `<div class="tt-warn">${chk.reason}</div>` : ''}`;
      const active = this.c.input?.targeting?.id === id ? ' active' : '';
      return `<button class="slot sk${locked ? ' locked' : ''}${!chk.ok && !locked ? ' off' : ''}${active}" data-skill="${id}" ${tip.attr(t)}><img src="${iconURL(d.icon, 'skill')}" alt=""><kbd>${KEYS[i]}</kbd>${cd ? `<span class="cd">${cd}</span>` : ''}${locked ? `<span class="lk">${d.level}</span>` : ''}</button>`;
    });
    slots.push(`<span class="sep"></span><button class="slot util" data-act="heal" ${tip.attr('<div class="tt-name">Schnell heilen</div><div class="tt-desc">Nutzt das passendste Heilmittel aus dem Rucksack.</div>')}><img src="${iconURL('nanogel')}" alt=""><kbd>H</kbd><span class="cnt">${heal}</span></button>`);
    slots.push(`<button class="slot util" data-act="rest" ${tip.attr('<div class="tt-name">Rasten (R)</div><div class="tt-desc">Wartet und regeneriert bis 70 % LP – nur ohne Gegner in Sicht.</div>')}><span class="gl">z</span><kbd>R</kbd></button>`);
    slots.push(`<button class="slot util" data-act="explore" ${tip.attr('<div class="tt-name">Auto-Erkunden (X)</div><div class="tt-desc">Läuft zu unerforschten Bereichen und Beute. Stoppt bei Gegnern.</div>')}><span class="gl">⌖</span><kbd>X</kbd></button>`);
    $('#hotbar').innerHTML = slots.join('');
  }
  invalidateHotbar() { this.lastSkillSig = ''; this.drawHotbar(); }
}
