// Dune-2 style conquest map: the campaign planets linked by hyperlanes. Conquered worlds
// fly the Alliance colours, locked worlds stay dim, the current target pulses.

import { Scene } from './Scene.js';
import { Backdrop } from '../common/Backdrop.js';
import { drawPixelCircle, drawDashedLine, drawCornerBrackets } from '../common/frames.js';
import { Button, WidgetGroup } from '../widgets/widgets.js';
import { BIOMES } from '../../data/biomes.js';
import { DIFFICULTIES } from '../../data/options.js';
import { SCREEN_W } from '../../data/constants.js';
import { SCENE } from './sceneNames.js';

const MAP_TOP = 22;
const INFO_Y = 292;

export class GalaxyScene extends Scene {
  constructor(services) {
    super(services);
    const { gfx, audio, settings, scenes } = services;
    this.backdrop = new Backdrop(gfx, { seed: 11, tint: '#173a5a', drift: 1.5, stars: 70 });
    this.missions = services.missions;
    this.nodes = this.missions.map((m, i) => ({
      mission: m,
      x: Math.round(40 + m.galaxy.x * 560),
      y: Math.round(MAP_TOP + 36 + m.galaxy.y * 240),
      size: i === this.missions.length - 1 ? 46 : 30 + (i % 3) * 4,
      spin: 0.04 + (i % 4) * 0.015,
    }));
    this.hover = null;
    this.selected = this.nodes.find((n) => n.mission.id === services.progress.nextTarget()) || this.nodes[0];
    this.ui = new WidgetGroup({ hover: () => audio.uiHover(), click: () => audio.uiClick() });
    DIFFICULTIES.forEach((d, i) => this.ui.add(new Button({
      x: 446 + i * 64, y: 4, w: 62, h: 14, label: d.label,
      active: () => settings.get('difficulty') === d.key,
      onClick: () => settings.set('difficulty', d.key),
    })));
    this.ui.add(new Button({ x: 8, y: INFO_Y + 44, w: 96, h: 16, label: 'Hauptmenü', onClick: () => scenes.go(SCENE.TITLE) }));
    this.startButton = this.ui.add(new Button({
      x: 506, y: INFO_Y + 40, w: 126, h: 20, label: 'Einsatzbesprechung',
      enabled: () => this._unlocked(this.selected),
      onClick: () => this._open(this.selected),
    }));
  }

  enter() {
    this.services.audio.music.play('galaxy');
  }

  _unlocked(node) { return !!node && this.services.progress.isUnlocked(node.mission.id); }

  _open(node) {
    if (!this._unlocked(node)) { this.services.audio.uiError(); return; }
    this.services.scenes.go(SCENE.BRIEFING, { missionId: node.mission.id });
  }

  _nodeAt(x, y) {
    return this.nodes.find((n) => Math.hypot(n.x - x, n.y - y) <= n.size / 2 + 4) || null;
  }

  update(dt) {
    super.update(dt);
    this.backdrop.update(dt);
    this.ui.update(dt);
  }

  draw(ctx) {
    const { gfx, progress } = this.services;
    const c = gfx.palette;
    this.backdrop.draw(ctx);

    // hyperlanes
    for (let i = 1; i < this.nodes.length; i++) {
      const a = this.nodes[i - 1], b = this.nodes[i];
      const open = progress.isUnlocked(b.mission.id);
      drawDashedLine(ctx, a.x, a.y, b.x, b.y, open ? c.cyanDim : '#262c36', 3, 3, open ? -this.time * 8 : 0);
      if (open && !progress.isConquered(b.mission.id)) {
        const t = (this.time * 0.4) % 1;
        ctx.fillStyle = c.cyan;
        ctx.fillRect(Math.round(a.x + (b.x - a.x) * t) - 1, Math.round(a.y + (b.y - a.y) * t) - 1, 3, 3);
      }
    }

    for (const n of this.nodes) this._drawNode(ctx, n);

    // header
    gfx.ui.panel(ctx, 0, 0, SCREEN_W, 22, 'dark');
    gfx.font.draw(ctx, 'GALAXIEKARTE  ·  ORION-SEKTOR', 8, 7, { color: c.amber, shadow: '#05070a' });
    gfx.font.draw(ctx, 'SCHWIERIGKEIT', 440, 7, { color: c.grey, align: 'right' });
    this._drawInfo(ctx);
    this.ui.draw(ctx, gfx);
  }

  _drawNode(ctx, n) {
    const { gfx, progress } = this.services;
    const c = gfx.palette;
    const id = n.mission.id;
    const unlocked = progress.isUnlocked(id);
    const conquered = progress.isConquered(id);
    const planet = gfx.planet(n.mission.biome, n.size, this.time * n.spin + id, { seed: id * 13 });
    ctx.globalAlpha = unlocked ? 1 : 0.28;
    ctx.drawImage(planet, Math.round(n.x - planet.width / 2), Math.round(n.y - planet.height / 2));
    ctx.globalAlpha = 1;
    const r = n.size / 2 + 4;
    if (conquered) {
      drawPixelCircle(ctx, n.x, n.y, r, '#3674c6');
      drawPixelCircle(ctx, n.x, n.y, r + 1, '#163064');
      // flag
      const fx = Math.round(n.x + r * 0.6), fy = Math.round(n.y - r - 6);
      ctx.fillStyle = '#c0c5ca'; ctx.fillRect(fx, fy, 1, 11);
      ctx.fillStyle = '#5c9ee8'; ctx.fillRect(fx + 1, fy, 7, 4);
      ctx.fillStyle = '#244f96'; ctx.fillRect(fx + 1, fy + 4, 7, 1);
      ctx.fillStyle = '#f2f4f0'; ctx.fillRect(fx + 3, fy + 1, 2, 2);
    }
    const isTarget = unlocked && !conquered && id === progress.nextTarget();
    if (isTarget) {
      const pulse = Math.floor(this.time * 4) % 2;
      drawCornerBrackets(ctx, n.x - r - 3 - pulse, n.y - r - 3 - pulse, (r + 3 + pulse) * 2 + 1, (r + 3 + pulse) * 2 + 1, c.amber, 6);
    }
    if (n === this.selected || n === this.hover) {
      drawPixelCircle(ctx, n.x, n.y, r + 3, n === this.hover ? c.white : c.amberDim);
    }
    const label = unlocked ? n.mission.planet.toUpperCase() : '???';
    gfx.font.draw(ctx, label, n.x, n.y + r + 5, { color: unlocked ? (conquered ? '#a2cdfb' : c.text) : c.grey, align: 'center', shadow: '#05070a' });
  }

  _drawInfo(ctx) {
    const { gfx, progress } = this.services;
    const c = gfx.palette;
    gfx.ui.panel(ctx, 0, INFO_Y, SCREEN_W, 68, 'plate');
    const n = this.hover || this.selected;
    if (!n) return;
    const m = n.mission;
    const unlocked = progress.isUnlocked(m.id);
    gfx.ui.panel(ctx, 112, INFO_Y + 6, 386, 56, 'screen');
    if (!unlocked) {
      gfx.font.draw(ctx, 'UNBEKANNTE WELT', 122, INFO_Y + 12, { color: c.grey, scale: 2 });
      gfx.font.draw(ctx, 'Erobern Sie zuerst die vorherigen Planeten.', 122, INFO_Y + 38, { color: c.grey });
      return;
    }
    gfx.font.draw(ctx, m.planet.toUpperCase(), 122, INFO_Y + 11, { color: c.amber, scale: 2, shadow: '#05070a' });
    gfx.font.draw(ctx, `${BIOMES[m.biome].name}  ·  Mission ${m.id}`, 490, INFO_Y + 12, { color: c.cyanDim, align: 'right' });
    gfx.font.draw(ctx, `"${m.title}"`, 122, INFO_Y + 33, { color: c.text });
    const conquered = progress.isConquered(m.id);
    const status = conquered ? 'EROBERT' : 'EINSATZ VERFÜGBAR';
    gfx.font.draw(ctx, status, 122, INFO_Y + 47, { color: conquered ? '#5c9ee8' : c.green });
    if (conquered) this._drawStars(ctx, 122 + gfx.font.measure(status) + 8, INFO_Y + 47, progress.bestRating(m.id));
  }

  _drawStars(ctx, x, y, rating) {
    for (let i = 0; i < 3; i++) {
      const col = i < rating ? '#f2dc4a' : '#3a404b';
      ctx.fillStyle = col;
      ctx.fillRect(x + i * 9 + 2, y, 3, 7);
      ctx.fillRect(x + i * 9, y + 2, 7, 3);
      ctx.fillRect(x + i * 9 + 1, y + 1, 5, 5);
    }
  }

  onInput(ev) {
    if (this.ui.handle(ev)) { if (ev.kind === 'pointermove') this.hover = null; return; }
    if (ev.kind === 'pointermove') {
      const n = this._nodeAt(ev.x, ev.y);
      if (n !== this.hover && n) this.services.audio.uiHover();
      this.hover = n;
    } else if (ev.kind === 'pointerdown' && ev.button === 0) {
      const n = this._nodeAt(ev.x, ev.y);
      if (!n) return;
      if (n === this.selected && this._unlocked(n)) { this.services.audio.uiConfirm(); this._open(n); return; }
      this.selected = n;
      this.services.audio.uiClick();
    } else if (ev.kind === 'dblclick') {
      const n = this._nodeAt(ev.x, ev.y);
      if (n) this._open(n);
    } else if (ev.kind === 'keydown') {
      if (ev.code === 'Escape') this.services.scenes.go(SCENE.TITLE);
      else if (ev.code === 'Enter') this._open(this.selected);
      else if (ev.code === 'ArrowRight' || ev.code === 'ArrowLeft') {
        const i = this.nodes.indexOf(this.selected) + (ev.code === 'ArrowRight' ? 1 : -1);
        if (this.nodes[i]) { this.selected = this.nodes[i]; this.services.audio.uiHover(); }
      }
    }
  }

  cursor() {
    return this.hover && this._unlocked(this.hover) ? 'select' : 'default';
  }
}
