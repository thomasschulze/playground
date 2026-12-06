// Landing cinematic (skippable): the planet swells in the viewport, then the dropship
// plunges through the atmosphere wrapped in re-entry plasma. Ends in the game scene.

import { Scene } from './Scene.js';
import { Backdrop } from '../common/Backdrop.js';
import { formatNumber } from '../common/frames.js';
import { SCREEN_W, SCREEN_H } from '../../data/constants.js';
import { SCENE } from './sceneNames.js';

const SPACE_TIME = 1.7;
const TOTAL_TIME = 5.2;
const SHIP_SCALE = 3;

/** Sky bands (top → bottom) per biome for the atmosphere phase. */
const SKY = {
  desert: ['#2a0e08', '#4a1a0c', '#6e2c12', '#93421a', '#b55e24', '#cf7c34', '#e09a4c', '#ecb76a'],
  ice:    ['#0a1424', '#12233c', '#1c3756', '#2a4e72', '#3f6a90', '#5f8aac', '#86abc8', '#b2cfe2'],
  jungle: ['#08160e', '#0e2414', '#16361c', '#204a26', '#2e6032', '#457a42', '#629556', '#86ae70'],
  moon:   ['#050608', '#0a0c10', '#111419', '#191d24', '#232831', '#2f3540', '#3e4552', '#525a68'],
  lava:   ['#120404', '#240806', '#3c0e08', '#58160a', '#78200c', '#9a3010', '#c04a16', '#e06a20'],
  toxic:  ['#120a1c', '#1c1030', '#2a1846', '#3a205a', '#4c2a6c', '#5e3a7a', '#704c86', '#86629a'],
  ashen:  ['#0e0606', '#1c0c0a', '#2c1410', '#3e1c16', '#52261c', '#683222', '#80402a', '#9a5236'],
};

export class LandingScene extends Scene {
  /** @param {import('./Scene.js').Services} services @param {import('./sceneNames.js').MissionParams} params */
  constructor(services, { missionId }) {
    super(services);
    this.missionId = missionId;
    this.mission = services.missions.find((m) => m.id === missionId);
    this.backdrop = new Backdrop(services.gfx, { seed: 31, tint: '#1a2a40', drift: 30, stars: 120 });
    this.sky = SKY[this.mission.biome] || SKY.desert;
    this.streaks = Array.from({ length: 70 }, () => this._newStreak(true));
    this.clouds = Array.from({ length: 7 }, (_, i) => ({ x: Math.random() * SCREEN_W, y: SCREEN_H + i * 70, w: 60 + Math.random() * 120, s: 0.6 + Math.random() * 0.6 }));
    this.sparks = [];
    this._voiced = false;
    this._done = false;
    this._shipCanvas = null;
  }

  enter() {
    const { audio } = this.services;
    audio.music.stop({ fade: 1.2 });
    audio.sfx('dropship_engine', { volume: 0.9 });
  }

  _newStreak(randomY = false) {
    return { x: Math.random() * SCREEN_W, y: randomY ? Math.random() * SCREEN_H : SCREEN_H + Math.random() * 40, len: 6 + Math.random() * 26, v: 420 + Math.random() * 520 };
  }

  _finish() {
    if (this._done) return;
    this._done = true;
    this.services.scenes.go(SCENE.GAME, { missionId: this.missionId });
  }

  update(dt) {
    super.update(dt);
    this.backdrop.update(dt);
    if (this.time > SPACE_TIME) {
      if (!this._voiced) { this._voiced = true; this.services.audio.voice.say('landing'); this.services.audio.sfx('dropship_engine', { volume: 0.7 }); }
      for (const s of this.streaks) { s.y -= s.v * dt; if (s.y + s.len < 0) Object.assign(s, this._newStreak()); }
      for (const cl of this.clouds) { cl.y -= 260 * cl.s * dt; if (cl.y + 40 < 0) { cl.y = 380 + Math.random() * 120; cl.x = Math.random() * SCREEN_W; } }
      const heat = this._heat();
      for (let i = 0; i < 6 * heat; i++) this.sparks.push({ x: 320 + (Math.random() - 0.5) * 50, y: 214 + Math.random() * 8, vx: (Math.random() - 0.5) * 80, vy: -160 - Math.random() * 220, life: 0.5 + Math.random() * 0.4 });
    }
    for (const p of this.sparks) { p.x += p.vx * dt; p.y += p.vy * dt; p.life -= dt; }
    this.sparks = this.sparks.filter((p) => p.life > 0);
    if (this.time >= TOTAL_TIME) this._finish();
  }

  /** Re-entry heat 0..1 over the atmosphere phase. */
  _heat() {
    const t = (this.time - SPACE_TIME) / (TOTAL_TIME - SPACE_TIME);
    return Math.max(0, Math.min(1, t < 0.15 ? t / 0.15 : t > 0.7 ? (1 - t) / 0.3 : 1));
  }

  draw(ctx) {
    if (this.time < SPACE_TIME) this._drawSpace(ctx);
    else this._drawAtmosphere(ctx);
    const { gfx } = this.services;
    gfx.font.draw(ctx, 'KLICKEN ZUM ÜBERSPRINGEN', 632, 348, { color: gfx.palette.grey, align: 'right', shadow: '#05070a' });
  }

  _drawSpace(ctx) {
    const { gfx } = this.services;
    this.backdrop.draw(ctx);
    const t = this.time / SPACE_TIME;
    const size = 120 + t * t * 760;
    const planet = gfx.planet(this.mission.biome, 160, this.time * 0.1, { seed: this.mission.id * 13 });
    const scale = size / 160;
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(planet, 320 - (planet.width * scale) / 2, 190 - (planet.height * scale) / 2, planet.width * scale, planet.height * scale);
    const shipY = 330 - t * 150;
    this._drawShip(ctx, 320, shipY, 2 - t * 0.8, 0.2);
    gfx.font.draw(ctx, `ANFLUG AUF ${this.mission.planet.toUpperCase()}`, 320, 24, { color: gfx.palette.amber, align: 'center', scale: 2, shadow: '#05070a' });
  }

  _drawAtmosphere(ctx) {
    const { gfx } = this.services;
    const c = gfx.palette;
    const bandH = SCREEN_H / this.sky.length;
    this.sky.forEach((col, i) => { ctx.fillStyle = col; ctx.fillRect(0, Math.floor(i * bandH), SCREEN_W, Math.ceil(bandH)); });
    for (const cl of this.clouds) {
      ctx.fillStyle = 'rgba(255,255,255,0.08)';
      ctx.fillRect(Math.round(cl.x - cl.w / 2), Math.round(cl.y), Math.round(cl.w), 14);
      ctx.fillRect(Math.round(cl.x - cl.w / 3), Math.round(cl.y - 6), Math.round(cl.w * 0.66), 26);
    }
    for (const s of this.streaks) {
      ctx.fillStyle = 'rgba(255,240,220,0.35)';
      ctx.fillRect(Math.round(s.x), Math.round(s.y), 1, Math.round(s.len));
    }
    const heat = this._heat();
    const jx = Math.round((Math.random() - 0.5) * 3 * heat), jy = Math.round((Math.random() - 0.5) * 2 * heat);
    for (const p of this.sparks) {
      ctx.fillStyle = p.life > 0.6 ? '#fff4b4' : p.life > 0.35 ? '#f8901e' : '#a02a06';
      ctx.fillRect(Math.round(p.x), Math.round(p.y), 1, 3);
    }
    this._drawShip(ctx, 320 + jx, 160 + jy, SHIP_SCALE, heat);
    // bow shock below the nose
    if (heat > 0.05) {
      const flick = Math.random() * 3;
      const rings = [['#ffffff', 10], ['#fff4b4', 16], ['#ffcc4a', 22], ['#f8901e', 29], ['#dc540e', 36]];
      for (const [col, r] of rings) {
        ctx.fillStyle = col;
        ctx.globalAlpha = heat * 0.85;
        const rr = r + flick;
        for (let a = -1.2; a <= 1.2; a += 0.04) {
          ctx.fillRect(Math.round(320 + jx + Math.sin(a) * rr * 1.6), Math.round(214 + jy + Math.cos(a) * rr * 0.55), 2, 2);
        }
      }
      ctx.globalAlpha = 1;
    }
    const k = (this.time - SPACE_TIME) / (TOTAL_TIME - SPACE_TIME);
    const altitude = Math.max(0, Math.round(42000 * (1 - k) * (1 - k)));
    gfx.ui.panel(ctx, 8, 8, 186, 40, 'dark');
    gfx.font.draw(ctx, k < 0.7 ? 'ATMOSPHÄRENEINTRITT' : 'LANDEANFLUG', 16, 14, { color: k < 0.7 ? c.red : c.green });
    gfx.font.draw(ctx, `HÖHE: ${formatNumber(altitude)} M`, 16, 28, { color: c.amber });
    gfx.font.draw(ctx, this.mission.planet.toUpperCase(), 632, 14, { color: c.amber, align: 'right', scale: 2, shadow: '#05070a' });
    if (k > 0.86) {
      ctx.fillStyle = `rgba(0,0,0,${Math.round(((k - 0.86) / 0.14) * 8) / 8})`;
      ctx.fillRect(0, 0, SCREEN_W, SCREEN_H);
    }
  }

  /** Dropship sprite pointing nose-down, scaled up with nearest neighbour. */
  _drawShip(ctx, x, y, scale, heat) {
    const spr = this.services.gfx.unitSprite('dropship', 'blue', { facing: Math.PI / 2, frame: Math.floor(this.time * 12) % 2 });
    ctx.imageSmoothingEnabled = false;
    const w = spr.canvas.width * scale, h = spr.canvas.height * scale;
    ctx.drawImage(spr.canvas, Math.round(x - spr.ox * scale), Math.round(y - spr.oy * scale), Math.round(w), Math.round(h));
    if (heat > 0.3) {
      ctx.globalCompositeOperation = 'lighter';
      ctx.globalAlpha = (heat - 0.3) * 0.35;
      ctx.drawImage(spr.canvas, Math.round(x - spr.ox * scale), Math.round(y - spr.oy * scale), Math.round(w), Math.round(h));
      ctx.globalAlpha = 1;
      ctx.globalCompositeOperation = 'source-over';
    }
  }

  onInput(ev) {
    if ((ev.kind === 'pointerdown' && this.time > 0.3) || (ev.kind === 'keydown' && ['Escape', 'Space', 'Enter'].includes(ev.code))) this._finish();
  }
}
