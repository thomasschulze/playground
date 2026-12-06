// Debriefing / statistics screen after a mission (victory or defeat).

import { Scene } from './Scene.js';
import { Backdrop } from '../common/Backdrop.js';
import { drawWindow, formatTime, formatNumber } from '../common/frames.js';
import { Button, WidgetGroup } from '../widgets/widgets.js';
import { rankTitle } from '../game/missionRating.js';
import { SCENE } from './sceneNames.js';

const COUNT_UP_TIME = 1.6;

export class DebriefScene extends Scene {
  /** @param {import('./Scene.js').Services} services @param {import('./sceneNames.js').DebriefParams} result */
  constructor(services, result) {
    super(services);
    this.result = result;
    this.mission = services.missions.find((m) => m.id === result.missionId);
    this.isFinal = result.won && this.mission.id === services.missions[services.missions.length - 1].id;
    const { gfx, audio, scenes } = services;
    this.backdrop = new Backdrop(gfx, { seed: result.won ? 41 : 43, tint: result.won ? '#1c3a5a' : '#4a1418', drift: 2 });
    this.ui = new WidgetGroup({ hover: () => audio.uiHover(), click: () => audio.uiClick() });
    if (result.won) {
      this.ui.add(new Button({
        x: 482, y: 330, w: 150, h: 22, label: this.isFinal ? 'Epilog' : 'Zur Galaxiekarte',
        onClick: () => scenes.go(this.isFinal ? SCENE.ENDING : SCENE.GALAXY),
      }));
    } else {
      this.ui.add(new Button({ x: 482, y: 330, w: 150, h: 22, label: 'Erneut versuchen', onClick: () => scenes.go(SCENE.BRIEFING, { missionId: result.missionId }) }));
      this.ui.add(new Button({ x: 8, y: 334, w: 120, h: 18, label: 'Galaxiekarte', onClick: () => scenes.go(SCENE.GALAXY) }));
    }
    this.ui.focus = this.ui.widgets[0];
  }

  enter() {
    this.services.audio.music.play(this.result.won ? 'victory' : 'defeat');
  }

  update(dt) {
    super.update(dt);
    this.backdrop.update(dt);
    this.ui.update(dt);
  }

  draw(ctx) {
    const { gfx } = this.services;
    const c = gfx.palette;
    const { won, stats, rating, time } = this.result;
    this.backdrop.draw(ctx);
    const planet = gfx.planet(this.mission.biome, 110, this.time * 0.06, { seed: this.mission.id * 13 });
    ctx.drawImage(planet, 54 - 0, 70);
    gfx.font.draw(ctx, won ? 'SIEG' : 'NIEDERLAGE', 320, 18, { color: won ? c.amber : c.red, align: 'center', scale: 3, shadow: '#05070a' });
    gfx.font.draw(ctx, `${this.mission.planet.toUpperCase()}  ·  ${this.mission.title}`, 320, 50, { color: c.cyan, align: 'center' });
    if (won) gfx.font.draw(ctx, `${this.mission.planet} gehört nun der Allianz.`, 112, 200, { color: '#a2cdfb', align: 'center' });
    else gfx.font.draw(ctx, 'Ihre Streitkräfte wurden vernichtet.', 112, 200, { color: c.red, align: 'center' });

    const r = drawWindow(ctx, gfx, 232, 70, 380, 236, 'EINSATZBERICHT');
    const k = Math.min(1, this.time / COUNT_UP_TIME);
    const rows = [
      ['Einsatzdauer', formatTime(time)],
      ['Einheiten produziert', stats.unitsBuilt],
      ['Einheiten verloren', stats.unitsLost],
      ['Feindeinheiten vernichtet', stats.unitsKilled],
      ['Gebäude errichtet', stats.buildingsBuilt],
      ['Gebäude verloren', stats.buildingsLost],
      ['Feindgebäude zerstört', stats.buildingsKilled],
      ['Xenit geerntet', `${formatNumber(stats.harvested * k)} CR`],
    ];
    rows.forEach(([label, value], i) => {
      const y = r.y + 4 + i * 16;
      gfx.font.draw(ctx, label, r.x + 4, y, { color: c.text });
      const shown = typeof value === 'number' ? String(Math.round(value * k)) : value;
      gfx.font.draw(ctx, shown, r.x + r.w - 4, y, { color: c.amber, align: 'right' });
      ctx.fillStyle = '#1b2129';
      ctx.fillRect(r.x, y + 12, r.w, 1);
    });
    const ry = r.y + 4 + rows.length * 16 + 10;
    gfx.font.draw(ctx, 'BEWERTUNG', r.x + 4, ry + 4, { color: c.grey });
    for (let i = 0; i < 3; i++) this._star(ctx, r.x + 90 + i * 22, ry, i < rating && this.time > COUNT_UP_TIME + i * 0.3);
    gfx.font.draw(ctx, rankTitle(rating).toUpperCase(), r.x + r.w - 4, ry + 4, { color: won ? c.green : c.red, align: 'right' });
    if (won && !this.isFinal) {
      const next = this.services.missions.find((m) => m.id === this.mission.id + 1);
      if (next) gfx.font.draw(ctx, `Nächstes Ziel: ${next.planet}  ·  Code ${this.services.progress.codeFor(next.id)}`, 320, 316, { color: c.cyanDim, align: 'center' });
    }
    this.ui.draw(ctx, gfx);
  }

  _star(ctx, x, y, lit) {
    const col = lit ? '#f2dc4a' : '#2c313b';
    const edge = lit ? '#968018' : '#161920';
    const rows = [[6, 2], [6, 2], [5, 4], [0, 14], [1, 12], [2, 10], [3, 8], [2, 10], [1, 12], [1, 4], [0, 3]];
    rows.forEach(([ox, w], i) => {
      if (i === 9) { ctx.fillStyle = col; ctx.fillRect(x + 1, y + i, 4, 1); ctx.fillRect(x + 9, y + i, 4, 1); return; }
      if (i === 10) { ctx.fillStyle = col; ctx.fillRect(x, y + i, 3, 1); ctx.fillRect(x + 11, y + i, 3, 1); return; }
      ctx.fillStyle = i === 3 ? edge : col;
      ctx.fillRect(x + ox, y + i, w, 1);
    });
  }

  onInput(ev) {
    if (this.ui.handle(ev)) return;
    if (ev.kind === 'pointerdown' && this.time < COUNT_UP_TIME) this.time = COUNT_UP_TIME + 1;
  }
}
