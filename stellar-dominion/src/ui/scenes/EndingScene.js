// Campaign epilogue: all conquered planets parade past, an epilogue text types out,
// then the credits scroll. Returns to the title screen.

import { Scene } from './Scene.js';
import { Backdrop } from '../common/Backdrop.js';
import { drawPixelCircle } from '../common/frames.js';
import { CREDITS_TEXT, drawCreditsBlock } from './InfoScenes.js';
import { SCREEN_H } from '../../data/constants.js';
import { SCENE } from './sceneNames.js';

const EPILOGUE = [
  'Mit dem Fall der Kommandozitadelle bricht das Vorg-Imperium zusammen.',
  'Acht Welten tragen nun die Farben der Terranischen Allianz.',
  'Die Randwelten sind frei – und Ihr Name, Kommandant, wird in den Sternenkarten weiterleben.',
];
const TEXT_TIME = 12;

export class EndingScene extends Scene {
  constructor(services) {
    super(services);
    this.backdrop = new Backdrop(services.gfx, { seed: 51, tint: '#183a6a', drift: 6, stars: 120 });
    this.lines = EPILOGUE.flatMap((p) => [...services.gfx.font.wrap(p, 480), '']);
    this.creditsHeight = 400;
  }

  enter() {
    this.services.audio.music.play('menu');
  }

  update(dt) {
    super.update(dt);
    this.backdrop.update(dt);
    if (this.time > TEXT_TIME + 40) this.services.scenes.go(SCENE.TITLE);
  }

  draw(ctx) {
    const { gfx, missions } = this.services;
    const c = gfx.palette;
    this.backdrop.draw(ctx);
    if (this.time < TEXT_TIME) {
      missions.forEach((m, i) => {
        const x = 50 + i * 77, y = 70 + Math.sin(this.time + i) * 4;
        const p = gfx.planet(m.biome, 34, this.time * 0.2 + i, { seed: m.id * 13 });
        ctx.drawImage(p, Math.round(x - p.width / 2), Math.round(y - p.height / 2));
        drawPixelCircle(ctx, x, y, 21, '#3674c6');
      });
      gfx.font.draw(ctx, 'SIEG DER ALLIANZ', 320, 120, { color: c.amber, align: 'center', scale: 3, shadow: '#05070a' });
      const chars = Math.floor(this.time * 40);
      let left = chars;
      this.lines.forEach((l, i) => {
        if (left <= 0) return;
        gfx.font.draw(ctx, l.slice(0, left), 80, 170 + i * 12, { color: c.text });
        left -= l.length;
      });
    } else {
      const y = SCREEN_H - (this.time - TEXT_TIME) * 22;
      this.creditsHeight = drawCreditsBlock(ctx, gfx, CREDITS_TEXT, y);
    }
  }

  onInput(ev) {
    if (ev.kind === 'keydown' && ev.code === 'Escape') this.services.scenes.go(SCENE.TITLE);
    if (ev.kind === 'pointerdown' && this.time < TEXT_TIME) this.time = TEXT_TIME;
  }
}
