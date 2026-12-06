// Mission briefing: planet portrait on a scanline screen, teletype briefing text,
// objectives and the mission code. "Landung starten" moves on to the landing cinematic.

import { Scene } from './Scene.js';
import { Backdrop } from '../common/Backdrop.js';
import { drawCornerBrackets } from '../common/frames.js';
import { Button, WidgetGroup } from '../widgets/widgets.js';
import { BIOMES } from '../../data/biomes.js';
import { FACTIONS } from '../../data/factions.js';
import { DIFFICULTIES } from '../../data/options.js';
import { SCREEN_W } from '../../data/constants.js';
import { SCENE } from './sceneNames.js';

const TEXT_X = 228;
const TEXT_W = 396;
const CHARS_PER_SECOND = 55;

export class BriefingScene extends Scene {
  /** @param {import('./Scene.js').Services} services @param {import('./sceneNames.js').MissionParams} params */
  constructor(services, { missionId }) {
    super(services);
    const { gfx, audio, scenes } = services;
    this.mission = services.missions.find((m) => m.id === missionId);
    this.backdrop = new Backdrop(gfx, { seed: 21, tint: '#20304a', drift: 2, stars: 50 });
    this.lines = this._layoutText();
    this.totalChars = this.lines.reduce((n, l) => n + l.length, 0);
    this.revealed = 0;
    this._typeClock = 0;
    this.ui = new WidgetGroup({ hover: () => audio.uiHover(), click: () => audio.uiClick() });
    this.ui.add(new Button({ x: 8, y: 336, w: 96, h: 18, label: 'Zurück', onClick: () => scenes.go(SCENE.GALAXY) }));
    this.launch = this.ui.add(new Button({
      x: 492, y: 332, w: 140, h: 22, label: 'Landung starten',
      onClick: () => { audio.uiConfirm(); scenes.go(SCENE.LANDING, { missionId }); },
    }));
    this.ui.focus = this.launch;
  }

  enter() {
    this.services.audio.music.play('briefing');
  }

  _layoutText() {
    const font = this.services.gfx.font;
    const out = [];
    for (const para of this.mission.briefing) {
      out.push(...font.wrap(para, TEXT_W));
      out.push('');
    }
    return out;
  }

  update(dt) {
    super.update(dt);
    this.backdrop.update(dt);
    this.ui.update(dt);
    if (this.revealed < this.totalChars) {
      const before = Math.floor(this.revealed);
      this.revealed = Math.min(this.totalChars, this.revealed + dt * CHARS_PER_SECOND);
      this._typeClock -= dt;
      if (Math.floor(this.revealed) > before && this._typeClock <= 0) {
        this.services.audio.uiTyping();
        this._typeClock = 0.07;
      }
    }
  }

  draw(ctx) {
    const { gfx, progress, settings } = this.services;
    const c = gfx.palette;
    const m = this.mission;
    this.backdrop.draw(ctx);
    gfx.ui.panel(ctx, 0, 0, SCREEN_W, 22, 'dark');
    gfx.font.draw(ctx, `EINSATZBESPRECHUNG  ·  MISSION ${m.id} VON ${this.services.missions.length}`, 8, 7, { color: c.amber, shadow: '#05070a' });
    const diff = DIFFICULTIES.find((d) => d.key === settings.get('difficulty'));
    gfx.font.draw(ctx, `SCHWIERIGKEIT: ${diff.label.toUpperCase()}`, 632, 7, { color: c.grey, align: 'right' });

    // planet portrait
    gfx.ui.panel(ctx, 8, 28, 206, 296, 'plate');
    gfx.ui.panel(ctx, 14, 34, 194, 176, 'screen');
    const planet = gfx.planet(m.biome, 150, this.time * 0.08, { seed: m.id * 13 });
    ctx.drawImage(planet, Math.round(111 - planet.width / 2), Math.round(122 - planet.height / 2));
    ctx.fillStyle = 'rgba(8,24,30,0.35)';
    for (let y = 35; y < 209; y += 2) ctx.fillRect(15, y, 192, 1);
    const scan = 35 + Math.floor((this.time * 40) % 174);
    ctx.fillStyle = 'rgba(95,214,234,0.12)'; ctx.fillRect(15, scan, 192, 2);
    drawCornerBrackets(ctx, 18, 38, 186, 168, c.cyanDim, 7);
    gfx.font.draw(ctx, m.planet.toUpperCase(), 111, 218, { color: c.amber, align: 'center', scale: 2, shadow: '#05070a' });
    gfx.font.draw(ctx, BIOMES[m.biome].name, 111, 242, { color: c.cyan, align: 'center' });
    const enemyNames = m.enemies.map((e) => FACTIONS[e.faction]?.short || e.faction).join(' + ');
    gfx.font.draw(ctx, `Gegner: ${enemyNames}`, 111, 256, { color: c.text, align: 'center' });
    gfx.font.draw(ctx, `Karte: ${m.mapSize} x ${m.mapSize}`, 111, 270, { color: c.grey, align: 'center' });
    gfx.ui.panel(ctx, 20, 288, 182, 28, 'inset');
    gfx.font.draw(ctx, 'MISSIONSCODE', 111, 292, { color: c.grey, align: 'center' });
    gfx.font.draw(ctx, progress.codeFor(m.id), 111, 303, { color: c.cyan, align: 'center' });

    // briefing text
    gfx.ui.panel(ctx, 220, 28, 412, 206, 'plate');
    gfx.ui.panel(ctx, 224, 32, 404, 198, 'screen');
    gfx.font.draw(ctx, m.title.toUpperCase(), TEXT_X, 38, { color: c.amber, scale: 2, shadow: '#05070a' });
    let left = Math.floor(this.revealed);
    let y = 62;
    for (const line of this.lines) {
      if (left <= 0) break;
      const shown = line.slice(0, left);
      left -= line.length;
      gfx.font.draw(ctx, shown, TEXT_X, y, { color: '#bfe8ee' });
      if (left <= 0 && Math.floor(this.time * 3) % 2 === 0) {
        ctx.fillStyle = c.cyan;
        ctx.fillRect(TEXT_X + gfx.font.measure(shown) + 2, y, 4, 8);
      }
      y += 11;
    }

    // objectives
    gfx.ui.panel(ctx, 220, 238, 412, 86, 'plate');
    gfx.ui.caption(ctx, 228, 245, 396, 'MISSIONSZIELE');
    let oy = 260;
    for (const o of m.objectives) {
      ctx.fillStyle = c.amber; ctx.fillRect(230, oy + 2, 4, 4);
      oy += 11 * gfx.font.drawWrapped(ctx, o.text, 240, oy, 384, { color: c.text });
    }
    if (m.objectives.some((o) => o.type === 'survive')) {
      gfx.font.draw(ctx, 'Halten Sie bis zum Eintreffen der Flotte durch.', 240, oy + 2, { color: c.grey });
    }
    this.ui.draw(ctx, gfx);
  }

  onInput(ev) {
    if (this.ui.handle(ev)) return;
    if (ev.kind === 'pointerdown' && this.revealed < this.totalChars) { this.revealed = this.totalChars; return; }
    if (ev.kind === 'keydown') {
      if (ev.code === 'Escape') this.services.scenes.go(SCENE.GALAXY);
      else if (this.revealed < this.totalChars) this.revealed = this.totalChars;
    }
  }
}
