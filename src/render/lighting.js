// Dynamisches Licht: Umgebungsfarbe + additive Lichtsprites mit Wandverdeckung, Flackern, Bloom.
import { fov } from '../core/grid.js';
import { TILE } from '../core/constants.js';
import { hex } from './pixel.js';

export const AMBIENT = {
  lager: { color: '#8088b0', rain: true, fog: 0.0, flash: true },
  ruinen: { color: '#6c7ca8', rain: true, fog: 0.0, flash: true },
  fabrik: { color: '#6a5a58', rain: false, fog: 0.0 },
  kern: { color: '#38486e', rain: false, fog: 0.0 },
};
const HALF = TILE / 2;

export class Lighting {
  constructor() {
    this.cv = document.createElement('canvas');
    this.ctx = this.cv.getContext('2d');
    this.sprites = new WeakMap();
    this.playerKey = null; this.playerSprite = null;
    this.level = null;
  }
  setLevel(level) { this.level = level; this.sprites = new WeakMap(); this.playerKey = null; }
  resize(w, h) { this.cv.width = w; this.cv.height = h; }

  /** Lichtsprite für eine Lichtquelle: Farbverlauf × Sichtmaske (Wände werfen Schatten). */
  makeSprite(level, lx, ly, r, color, occlude = true) {
    const size = (r * 2 + 1) * HALF;
    const c = document.createElement('canvas'); c.width = c.height = size;
    const x = c.getContext('2d');
    const rgb = hex(color);
    const cx = size / 2, rad = r * HALF + HALF * 0.4;
    const g = x.createRadialGradient(cx, cx, 0, cx, cx, rad);
    g.addColorStop(0, `rgba(${rgb[0]},${rgb[1]},${rgb[2]},1)`);
    g.addColorStop(0.35, `rgba(${rgb[0]},${rgb[1]},${rgb[2]},0.62)`);
    g.addColorStop(0.7, `rgba(${rgb[0]},${rgb[1]},${rgb[2]},0.2)`);
    g.addColorStop(1, `rgba(${rgb[0]},${rgb[1]},${rgb[2]},0)`);
    x.fillStyle = g; x.fillRect(0, 0, size, size);
    if (occlude && level) {
      const n = r * 2 + 1;
      const m = document.createElement('canvas'); m.width = m.height = n;
      const mx = m.getContext('2d');
      mx.fillStyle = '#fff';
      const set = new Set();
      fov(level, lx, ly, r + 1, (px, py) => { set.add(`${px},${py}`); });
      // Wandfelder am Rand der Sichtfläche mitbeleuchten, damit Wandflächen Licht bekommen
      for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) {
        const px = lx + dx, py = ly + dy;
        let lit = set.has(`${px},${py}`);
        if (!lit && level.inBounds(px, py) && level.isOpaque(px, py)) {
          for (let ax = -1; ax <= 1 && !lit; ax++) for (let ay = -1; ay <= 1; ay++) if (set.has(`${px + ax},${py + ay}`) && !level.isOpaque(px + ax, py + ay)) { lit = true; break; }
        }
        if (lit) mx.fillRect(dx + r, dy + r, 1, 1);
      }
      const big = document.createElement('canvas'); big.width = big.height = size;
      const bx = big.getContext('2d');
      bx.imageSmoothingEnabled = true; bx.filter = 'blur(2.5px)';
      bx.drawImage(m, 0, 0, size, size);
      x.globalCompositeOperation = 'destination-in';
      x.drawImage(big, 0, 0);
    }
    return { c, size, r };
  }
  spriteFor(light) {
    let s = this.sprites.get(light);
    if (!s) { s = this.makeSprite(this.level, light.x, light.y, Math.ceil(light.r), light.color, !light.noOcclude); this.sprites.set(light, s); }
    return s;
  }

  /** Zeichnet den Lichtpuffer; camX/camY in Weltpixeln. */
  render({ camX, camY, w, h, ambient, time, level, player, flash = 0, extraLights = [] }) {
    const ctx = this.ctx;
    ctx.globalCompositeOperation = 'source-over';
    ctx.fillStyle = ambient; ctx.fillRect(0, 0, w, h);
    ctx.globalCompositeOperation = 'lighter';
    const drawLight = (spr, wx, wy, intensity, tint = null) => {
      const sx = Math.round(wx * TILE + TILE / 2 - camX - spr.size), sy = Math.round(wy * TILE + TILE / 2 - camY - spr.size);
      ctx.globalAlpha = Math.min(1, intensity);
      ctx.drawImage(spr.c, sx / 1 + spr.size - spr.size, sy + spr.size - spr.size, spr.size * 2, spr.size * 2);
    };
    // Statische Lichter
    const x0 = camX / TILE - 12, y0 = camY / TILE - 12, x1 = (camX + w) / TILE + 12, y1 = (camY + h) / TILE + 12;
    for (const l of level.lights) {
      if (l.x < x0 || l.x > x1 || l.y < y0 || l.y > y1) continue;
      if (!level.explored[l.y * level.w + l.x]) continue;
      const spr = this.spriteFor(l);
      const fl = l.flicker ? 1 - l.flicker * (0.5 + 0.5 * Math.sin(time * 9 + l.x * 3.1 + l.y * 1.7) * Math.sin(time * 5.3 + l.x)) - l.flicker * 0.3 * Math.random() : 1;
      drawLight(spr, l.x - 0.5 + 0.5, l.y - 0.5 + 0.5, l.intensity * fl);
    }
    // Bewegliche Lichter (Spieler, Projektile, Explosionen)
    for (const e of extraLights) {
      if (!e.sprite) continue;
      const sx = Math.round(e.px - camX - e.sprite.size), sy = Math.round(e.py - camY - e.sprite.size);
      ctx.globalAlpha = Math.min(1, e.intensity);
      ctx.drawImage(e.sprite.c, sx, sy, e.sprite.size * 2, e.sprite.size * 2);
    }
    ctx.globalAlpha = 1;
    if (flash > 0) { ctx.globalCompositeOperation = 'lighter'; ctx.fillStyle = `rgba(150,170,255,${flash * 0.6})`; ctx.fillRect(0, 0, w, h); }
    ctx.globalCompositeOperation = 'source-over';
    return this.cv;
  }
}
