import { SKILLS } from '../data/skills.js';
import { CLASSES } from '../data/classes.js';
import { BASES } from '../data/items.js';
import { PROP_DEFS } from '../data/tiles.js';
import { ENEMIES } from '../data/enemies.js';
import { STATUS } from '../data/status.js';
import { findPath, hasLOS } from '../core/grid.js';
import { dist } from '../core/constants.js';
import { canUseSkill, validTargets } from '../game/skillbook.js';
import { hitChance } from '../game/combat.js';
import { esc } from './format.js';

const MOVE = {
  KeyW: [0, -1], ArrowUp: [0, -1], Numpad8: [0, -1], KeyS: [0, 1], ArrowDown: [0, 1], Numpad2: [0, 1], KeyA: [-1, 0], ArrowLeft: [-1, 0], Numpad4: [-1, 0], KeyD: [1, 0], ArrowRight: [1, 0], Numpad6: [1, 0],
  KeyQ: [-1, -1], Numpad7: [-1, -1], KeyE: [1, -1], Numpad9: [1, -1], KeyZ: [-1, 1], KeyY: [-1, 1], Numpad1: [-1, 1], KeyC: [1, 1], Numpad3: [1, 1],
};

/** Übersetzt Maus und Tastatur in Spielbefehle; verwaltet Zielmodus, Auto-Reise und Auto-Erkunden. */
export class Input {
  constructor(ctx) {
    this.c = ctx; this.targeting = null; this.exploring = false; this.pending = null; this.timer = 0; this.lastKey = 0; this.hoverTile = null;
    const cv = ctx.renderer.cv;
    cv.addEventListener('mousemove', (e) => this.onMove(e));
    cv.addEventListener('mouseleave', () => { this.hoverTile = null; this.clearHover(); });
    cv.addEventListener('mousedown', (e) => { if (e.button === 0) this.onClick(e); else if (e.button === 2) this.cancel(); });
    cv.addEventListener('contextmenu', (e) => e.preventDefault());
    window.addEventListener('keydown', (e) => this.onKey(e));
    ctx.hud.root.addEventListener('click', (e) => this.onHud(e));
    ctx.game.bus.on('levelchanged', () => { this.stopAuto(); this.cancel(); });
    ctx.game.bus.on('hit', (e) => { if (e.target === ctx.game.player) this.stopAuto(); });
    ctx.game.bus.on('spotted', () => this.stopAuto());
  }
  get g() { return this.c.game; }
  get live() { return this.g.mode === 'play' && !this.c.modal.isOpen; }
  stopAuto() { this.exploring = false; this.pending = null; this.g.cancelTravel(); }

  // ------------------------------------------------------------ Tastatur
  onKey(e) {
    if (/INPUT|TEXTAREA/.test(e.target.tagName)) return;
    const k = e.code;
    if (k === 'Escape') { e.preventDefault(); if (this.targeting) return this.cancel(); if (this.c.modal.isOpen) return this.c.modal.id === 'title' || this.c.modal.id === 'gameover' ? null : this.c.modal.close(); if (this.g.mode === 'play') this.c.screens.menu(); return; }
    if (this.g.mode !== 'play') return;
    const panel = { KeyI: 'inventory', KeyK: 'character', KeyJ: 'quests' }[k];
    if (panel) { e.preventDefault(); this.cancel(); this.c.ui.toggle(panel); return; }
    if (this.c.modal.isOpen) return;
    this.stopAuto();
    const now = performance.now();
    if (MOVE[k]) { e.preventDefault(); if (e.repeat && now - this.lastKey < 90) return; this.lastKey = now; this.cancel(); this.g.step(...MOVE[k]); return; }
    const m = /^Digit([1-6])$/.exec(k);
    if (m) { e.preventDefault(); this.beginSkill(CLASSES[this.g.player.classId].skills[+m[1] - 1]); return; }
    switch (k) {
      case 'Space': case 'Period': case 'Numpad5': e.preventDefault(); this.cancel(); this.g.wait(); break;
      case 'KeyF': case 'Enter': case 'NumpadEnter': e.preventDefault(); this.g.interact(); break;
      case 'KeyR': if (!this.g.restStep()) this.g.log(this.g.hostilesVisible(true).length ? 'Nicht mit Gegnern in Sicht.' : 'Du bist fit genug (Rasten bis 70 % LP).', 'hint'); break;
      case 'KeyX': this.startExplore(); break;
      case 'KeyH': this.g.quickHeal(); break;
      case 'KeyG': this.g.pickupHere(); break;
    }
  }
  onHud(e) {
    if (!this.live) return;
    const sk = e.target.closest('[data-skill]'), act = e.target.closest('[data-act]');
    if (sk) { this.stopAuto(); this.beginSkill(sk.dataset.skill); }
    else if (act) {
      this.stopAuto();
      if (act.dataset.act === 'heal') this.g.quickHeal();
      else if (act.dataset.act === 'rest') this.g.restStep();
      else if (act.dataset.act === 'explore') this.startExplore();
    }
  }
  startExplore() { if (!this.live) return; this.cancel(); this.exploring = true; this.timer = 0; }

  // ------------------------------------------------------------ Zielmodus
  beginSkill(id) {
    if (!this.live) return;
    const g = this.g, def = SKILLS[id];
    if (!def) return;
    if (this.targeting?.id === id) return this.cancel();
    this.cancel();
    const chk = canUseSkill(g, id);
    if (!chk.ok) { g.log(chk.reason, 'warn'); this.c.audio.play('deny'); return; }
    if (def.target === 'self') { g.useSkill(id); return; }
    const valid = validTargets(g, id);
    if (!valid.length) { g.log(def.target === 'enemy' ? 'Kein Ziel in Reichweite.' : 'Kein gültiges Zielfeld.', 'warn'); this.c.audio.play('deny'); return; }
    this.targeting = { kind: 'skill', id, valid, aoe: def.aoe || 0 };
    this.c.renderer.overlays.valid = valid; this.c.renderer.overlays.color = '#ffd24a';
    this.c.hud.setHint(`${def.name}: Ziel wählen (Klick) · Esc/Rechtsklick bricht ab`); this.c.hud.invalidateHotbar();
  }
  beginThrow(it) {
    if (!this.live) return;
    const g = this.g, p = g.player, L = g.level, th = BASES[it.base].use.throw;
    const valid = [];
    for (let dy = -6; dy <= 6; dy++) for (let dx = -6; dx <= 6; dx++) {
      const x = p.x + dx, y = p.y + dy;
      if (!L.inBounds(x, y) || !L.visible[y * L.w + x] || (dx === 0 && dy === 0) || L.isWall(x, y)) continue;
      if (hasLOS(L, p.x, p.y, x, y)) valid.push({ x, y });
    }
    this.cancel();
    this.targeting = { kind: 'throw', uid: it.uid, valid, aoe: th.r };
    this.c.renderer.overlays.valid = valid; this.c.hud.setHint(`${it.name} werfen: Zielfeld wählen · Esc bricht ab`);
  }
  cancel() {
    if (!this.targeting) return;
    this.targeting = null; const o = this.c.renderer.overlays; o.valid = []; o.aoe = []; o.path = [];
    this.c.hud.setHint(''); this.c.hud.invalidateHotbar();
  }

  // ------------------------------------------------------------ Maus
  tileFromEvent(e) { const t = this.c.renderer.screenToTile(e.clientX, e.clientY); return this.g.level.inBounds(t.x, t.y) ? t : null; }
  clearHover() { const o = this.c.renderer.overlays; o.hover = null; o.path = []; o.hoverActor = null; if (!this.targeting) o.aoe = []; this.c.tip.hide(); }
  onMove(e) {
    if (!this.live) return this.clearHover();
    const g = this.g, o = this.c.renderer.overlays, t = this.tileFromEvent(e);
    this.hoverTile = t;
    if (!t || !g.level.explored[t.y * g.level.w + t.x]) return this.clearHover();
    o.hover = t;
    o.hoverActor = g.level.visible[t.y * g.level.w + t.x] ? g.level.actorAt(t.x, t.y) : null;
    if (this.targeting) {
      const ok = this.targeting.valid.some((v) => v.x === t.x && v.y === t.y);
      o.color = ok ? '#ffd24a' : '#7a7a86';
      o.aoe = ok && this.targeting.aoe ? g.areaTiles(t.x, t.y, this.targeting.aoe).filter((a) => g.level.inBounds(a.x, a.y) && !g.level.isWall(a.x, a.y)) : [];
      o.path = [];
    } else {
      o.color = o.hoverActor && o.hoverActor.kind === 'enemy' ? '#ff5a4a' : '#ffffff';
      const far = !(o.hoverActor && o.hoverActor.kind === 'enemy') && dist(t, g.player) > 1 && !g.hostilesVisible(true).length;
      o.path = far ? (g.planPath(t.x, t.y) || []) : [];
    }
    this.hoverInfo(e, t);
  }
  hoverInfo(e, t) {
    const g = this.g, d = g.describeTile(t.x, t.y), tip = this.c.tip;
    if (!d) return tip.hide();
    const lines = [];
    const a = d.actor;
    if (a && a.kind === 'enemy') {
      const ch = hitChance(g.player, a), ts = ENEMIES[a.tpl];
      lines.push(`<div class="tt-name" style="color:#ff8a7a">${esc(a.name)} <small>Stufe ${a.level}</small></div>`);
      lines.push(`<div class="tt-line">LP <b>${Math.ceil(a.hp)}/${a.maxHp}</b> · Rüstung <b>${a.armor}</b></div>`);
      lines.push(`<div class="tt-line">Deine Trefferchance: <b class="${ch >= 70 ? 'up' : ch < 50 ? 'down' : ''}">${ch} %</b></div>`);
      if (a.pending) lines.push('<div class="tt-warn">⚠ Greift im nächsten Zug an – rote Felder meiden!</div>');
      if (a.state === 'sleep') lines.push('<div class="tt-sub">schläft</div>');
      if (a.statuses.length) lines.push(`<div class="tt-sub">${a.statuses.map((s) => `${STATUS[s.id].name} (${s.turns})`).join(', ')}</div>`);
      if (ts?.desc) lines.push(`<div class="tt-desc">${esc(ts.desc)}</div>`);
    } else if (a && a.kind === 'npc') {
      lines.push(`<div class="tt-name" style="color:${a.color || '#fff'}">${esc(a.name)}</div><div class="tt-sub">Klick: ansprechen</div>`);
    } else if (a && a.kind === 'player') lines.push(`<div class="tt-name">${esc(a.name)}</div><div class="tt-sub">Klick: interagieren</div>`);
    for (const g2 of d.items || []) lines.push(`<div class="tt-line">▪ ${esc(g2.item.name)}${g2.item.qty > 1 ? ` ×${g2.item.qty}` : ''}</div>`);
    if (d.prop) { const def = PROP_DEFS[d.prop.type]; lines.push(`<div class="tt-line">${esc(def.name || d.prop.type)}${def.interact ? ' – Klick: benutzen' : def.breakable ? ' – zerstörbar' : ''}</div>`); }
    if (!lines.length) { const st = g.level.stairs[`${t.x},${t.y}`]; if (st) lines.push(`<div class="tt-name">${esc(st.label || 'Treppe')}</div>${st.recommend ? `<div class="tt-sub">Empfohlen: Stufe ${st.recommend}</div>` : ''}`); }
    if (!lines.length) return tip.hide();
    tip.show(lines.join(''), e.clientX, e.clientY);
  }
  onClick(e) {
    if (!this.live) return;
    const g = this.g, L = g.level, t = this.tileFromEvent(e);
    if (!t) return;
    if (this.targeting) {
      const tg = this.targeting;
      if (!tg.valid.some((v) => v.x === t.x && v.y === t.y)) { g.log('Dort kannst du nicht hinzielen.', 'warn'); this.c.audio.play('deny'); return; }
      this.cancel();
      if (tg.kind === 'skill') g.useSkill(tg.id, { x: t.x, y: t.y }); else g.useItem(tg.uid, { x: t.x, y: t.y });
      return;
    }
    this.stopAuto();
    const p = g.player;
    if (!L.explored[t.y * L.w + t.x]) return;
    if (t.x === p.x && t.y === p.y) { g.pickupHere(); g.interact(); return; }
    const vis = L.visible[t.y * L.w + t.x];
    const a = vis ? L.actorAt(t.x, t.y) : null;
    if (a && a.kind === 'enemy') { if (g.canAttack(a)) g.attack(a); else this.approach(a, false); return; }
    if (a && a.kind === 'npc') { if (dist(a, p) <= 1) g.talk(a); else this.approach(a, true); return; }
    const pr = L.propAt(t.x, t.y);
    if (pr && PROP_DEFS[pr.type].interact) { if (dist(pr, p) <= 1) g.interactProp(pr); else this.approach(pr, true, 'prop'); return; }
    if (pr && PROP_DEFS[pr.type].breakable && dist(pr, p) <= 1) { g.step(t.x - p.x, t.y - p.y); return; }
    if (dist(t, p) === 1 && L.isWalkable(t.x, t.y)) { g.step(t.x - p.x, t.y - p.y); return; }
    g.startTravel(t.x, t.y);
  }
  /** Läuft zu einem Feld neben dem Ziel; bei interact danach ansprechen/benutzen. */
  approach(target, interact, kind = 'actor') {
    const g = this.g, p = g.player, L = g.level;
    const pass = (x, y) => L.isWalkable(x, y) && !L.actorAt(x, y);
    const path = findPath(L, p.x, p.y, target.x, target.y, pass, { goalAdjacent: true, maxNodes: 5000 });
    if (!path || !path.length) { g.log('Dorthin führt kein Weg.', 'hint'); return; }
    if (interact) this.pending = { target, kind };
    if (g.hostilesVisible(true).length) { const n = path[0]; g.step(n.x - p.x, n.y - p.y); return; }
    g.followPath(path);
  }

  // ------------------------------------------------------------ Automatik (aus der Hauptschleife)
  update(dt) {
    const g = this.g;
    if (!this.live) { if (this.exploring) this.exploring = false; return; }
    this.timer -= dt;
    if (this.timer > 0) return;
    if (g.travel) { this.timer = 0.075; g.travelStep(); if (!g.travel) this.afterTravel(); return; }
    if (this.pending) { this.afterTravel(); return; }
    if (this.exploring) {
      this.timer = 0.085;
      const r = g.exploreStep();
      if (r !== 'ok') this.exploring = false;
    }
  }
  afterTravel() {
    const pd = this.pending; this.pending = null;
    if (!pd) return;
    const g = this.g, p = g.player;
    if (dist(pd.target, p) > 1) return;
    if (pd.kind === 'prop') g.interactProp(pd.target); else if (pd.target.kind === 'npc') g.talk(pd.target);
  }
}
