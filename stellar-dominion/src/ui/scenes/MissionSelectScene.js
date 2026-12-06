// Mission select: replay any unlocked mission, or enter a mission code to unlock more.

import { Scene } from './Scene.js';
import { Backdrop } from '../common/Backdrop.js';
import { drawHeading } from '../common/frames.js';
import { Button, TextField, WidgetGroup } from '../widgets/widgets.js';
import { BIOMES } from '../../data/biomes.js';
import { SCENE } from './sceneNames.js';

export class MissionSelectScene extends Scene {
  constructor(services) {
    super(services);
    const { gfx, audio, scenes, progress, missions } = services;
    this.backdrop = new Backdrop(gfx, { seed: 17, tint: '#1a2a4a', drift: 2 });
    this.feedback = '';
    this.feedbackOk = false;
    this.ui = new WidgetGroup({ hover: () => audio.uiHover(), click: () => audio.uiClick() });
    missions.forEach((m, i) => {
      const col = i % 2, row = Math.floor(i / 2);
      this.ui.add(new Button({
        x: 60 + col * 264, y: 70 + row * 46, w: 256, h: 40, label: '',
        enabled: () => progress.isUnlocked(m.id),
        onClick: () => scenes.go(SCENE.BRIEFING, { missionId: m.id }),
        icon: (ctx, cx, cy, state) => this._drawEntry(ctx, m, cx - 128, cy - 20, state),
      }));
    });
    this.field = this.ui.add(new TextField({
      x: 250, y: 274, w: 90, maxLength: 6, allowed: /[A-Z0-9]/, placeholder: 'CODE',
      onSubmit: (code) => this._redeem(code),
    }));
    this.ui.add(new Button({ x: 346, y: 274, w: 80, h: 16, label: 'Eingeben', onClick: () => this._redeem(this.field.value) }));
    this.ui.add(new Button({ x: 8, y: 334, w: 100, h: 18, label: 'Zurück', onClick: () => scenes.go(SCENE.TITLE) }));
  }

  _redeem(code) {
    const id = this.services.progress.redeemCode(code);
    if (id === null) {
      this.feedback = 'Ungültiger Code.';
      this.feedbackOk = false;
      this.services.audio.uiError();
    } else {
      const m = this.services.missions.find((x) => x.id === id);
      this.feedback = `Freigeschaltet bis Mission ${id}: ${m.planet}`;
      this.feedbackOk = true;
      this.services.audio.uiConfirm();
      this.field.value = '';
    }
  }

  _drawEntry(ctx, m, x, y, state) {
    const { gfx, progress } = this.services;
    const c = gfx.palette;
    const unlocked = state !== 'disabled';
    const planet = gfx.planet(m.biome, 28, this.time * 0.1 + m.id, { seed: m.id * 13 });
    ctx.globalAlpha = unlocked ? 1 : 0.3;
    ctx.drawImage(planet, x + 6, y + 20 - planet.height / 2);
    ctx.globalAlpha = 1;
    gfx.font.draw(ctx, unlocked ? `${m.id}. ${m.planet.toUpperCase()}` : `${m.id}. ???`, x + 44, y + 8, { color: unlocked ? c.amber : c.grey });
    gfx.font.draw(ctx, unlocked ? `${m.title} · ${BIOMES[m.biome].name}` : 'Gesperrt', x + 44, y + 22, { color: unlocked ? c.text : c.grey });
    if (progress.isConquered(m.id)) gfx.font.draw(ctx, 'EROBERT', x + 250, y + 8, { color: '#5c9ee8', align: 'right' });
  }

  update(dt) {
    super.update(dt);
    this.backdrop.update(dt);
    this.ui.update(dt);
  }

  draw(ctx) {
    const { gfx } = this.services;
    const c = gfx.palette;
    this.backdrop.draw(ctx);
    drawHeading(ctx, gfx, 'MISSIONSWAHL', 320, 18);
    this.ui.draw(ctx, gfx);
    gfx.font.draw(ctx, 'Missionscode:', 244, 278, { color: c.text, align: 'right' });
    if (this.feedback) gfx.font.draw(ctx, this.feedback, 320, 298, { color: this.feedbackOk ? c.green : c.red, align: 'center' });
  }

  onInput(ev) {
    if (this.ui.handle(ev)) return;
    if (ev.kind === 'keydown' && ev.code === 'Escape') this.services.scenes.go(SCENE.TITLE);
  }
}
