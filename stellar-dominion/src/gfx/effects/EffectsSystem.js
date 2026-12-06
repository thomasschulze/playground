// Particle / effect system in world pixel space: explosions, smoke, fire, sparks,
// debris, dust, tracers, muzzle flashes, shock rings, floating text and scorch decals.

import { RAMPS } from '../palette.js';
import { hash2 } from '../core/noise.js';

const MAX_PARTICLES = 1600;
const FIRE = RAMPS.fire;

const quantAlpha = (a) => Math.max(0, Math.min(1, Math.round(a * 4) / 4));

export class EffectsSystem {
  /**
   * @param {SpriteBank} sprites
   * @param {PixelFont} font
   * @param {{ decalCtx?: CanvasRenderingContext2D, canDecal?: (px:number, py:number) => boolean }} opts
   */
  constructor(sprites, font, opts = {}) {
    this.sprites = sprites;
    this.font = font;
    this.decalCtx = opts.decalCtx || null;
    this.canDecal = opts.canDecal || (() => true);
    this.particles = [];
    this._seed = 1;
    this._recentBooms = [];
    this.time = 0;
  }

  _rand() {
    this._seed = (this._seed * 1664525 + 1013904223) >>> 0;
    return this._seed / 4294967296;
  }

  _add(p) {
    if (this.particles.length >= MAX_PARTICLES) this.particles.shift();
    p.age = 0;
    this.particles.push(p);
    return p;
  }

  // ------------------------------------------------------------ emitters (world px)

  explosion(x, y, size = 2) {
    const now = this.time;
    this._recentBooms = this._recentBooms.filter((b) => now - b.t < 0.12);
    if (this._recentBooms.some((b) => Math.abs(b.x - x) < 10 && Math.abs(b.y - y) < 10 && b.size >= size)) return;
    this._recentBooms.push({ x, y, size, t: now });
    const frames = this.sprites.explosion(size);
    this._add({ kind: 'boom', x, y, z: 0, frames, life: frames.length * 0.055 });
    const n = size * 4;
    for (let i = 0; i < n; i++) this.debris(x, y, 1);
    for (let i = 0; i < size * 2; i++) this.smoke(x + (this._rand() - 0.5) * size * 6, y + (this._rand() - 0.5) * size * 4, 2 + size, 1.2 + size * 0.4);
    this.sparks(x, y, 3 + size * 3);
    if (size >= 2) this.scorch(x, y, 3 + size * 2);
    if (size >= 3) this.ring(x, y, size * 7, '#ffd890');
  }

  smoke(x, y, r = 3, life = 1.6, tone = 'smoke', rise = 9) {
    const rr = Math.max(2, Math.min(9, Math.round(r)));
    this._add({
      kind: 'smoke', x, y, z: 0, vx: (this._rand() - 0.4) * 5, vy: (this._rand() - 0.5) * 3, vz: rise * (0.6 + this._rand() * 0.6),
      life: life * (0.8 + this._rand() * 0.4), sprite: this.sprites.smoke(rr, tone), sprite2: this.sprites.smoke(Math.min(9, rr + 2), tone),
    });
  }

  fire(x, y, z = 0) {
    this._add({ kind: 'fire', x: x + (this._rand() - 0.5) * 4, y, z, vx: (this._rand() - 0.5) * 6, vy: 0, vz: 14 + this._rand() * 12, life: 0.35 + this._rand() * 0.3 });
  }

  sparks(x, y, n = 6, color = null) {
    for (let i = 0; i < n; i++) {
      const a = this._rand() * Math.PI * 2, sp = 20 + this._rand() * 50;
      this._add({ kind: 'spark', x, y, z: 2, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp * 0.7, vz: 20 + this._rand() * 40, life: 0.25 + this._rand() * 0.35, color });
    }
  }

  debris(x, y, n = 4) {
    for (let i = 0; i < n; i++) {
      const a = this._rand() * Math.PI * 2, sp = 15 + this._rand() * 45;
      this._add({ kind: 'debris', x, y, z: 3, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp * 0.7, vz: 30 + this._rand() * 50, life: 0.8 + this._rand() * 0.6, shade: this._rand() < 0.5 ? '#2a2f39' : '#555c67' });
    }
  }

  dust(x, y, tone = 'dust', r = 3) {
    this._add({
      kind: 'smoke', x: x + (this._rand() - 0.5) * 6, y: y + (this._rand() - 0.5) * 4, z: 0, vx: (this._rand() - 0.5) * 8, vy: (this._rand() - 0.5) * 4, vz: 3,
      life: 0.7 + this._rand() * 0.5, sprite: this.sprites.smoke(r, tone), sprite2: this.sprites.smoke(r + 1, tone),
    });
  }

  tracer(x0, y0, x1, y1, color = '#ffe890') {
    this._add({ kind: 'tracer', x: x0, y: y0, x1, y1, z: 0, life: 0.07, color });
    this._add({ kind: 'spark', x: x1, y: y1, z: 1, vx: (this._rand() - 0.5) * 30, vy: (this._rand() - 0.5) * 20, vz: 25, life: 0.15, color: '#fff2b0' });
    if (this._rand() < 0.5) this.dust(x1, y1, 'dust', 2);
  }

  muzzle(x, y, angle, size = 1) {
    this._add({ kind: 'muzzle', x, y, z: 0, angle, size, life: 0.08 });
  }

  ring(x, y, radius, color) {
    this._add({ kind: 'ring', x, y, z: 0, radius, color, life: 0.4 });
  }

  plasmaBurst(x, y) {
    this.ring(x, y, 14, '#ff6ec4');
    this.sparks(x, y, 10, '#ffc4ea');
    this._add({ kind: 'boom', x, y, z: 0, frames: this.sprites.explosion(1), life: 0.3 });
  }

  text(x, y, str, color = '#6ee26a', owner = null) {
    this._add({ kind: 'text', x, y, z: 0, vz: 14, str, color, owner, life: 1.3 });
  }

  /** Paint a permanent scorch mark onto the terrain canvas. */
  scorch(x, y, r) {
    if (!this.decalCtx || !this.canDecal(x, y)) return;
    const rr = Math.max(3, Math.min(12, Math.round(r)));
    this.sprites.scorch(rr, Math.floor(hash2(x | 0, y | 0, 3) * 4)).draw(this.decalCtx, x, y);
  }

  /** Paint permanent rubble over a destroyed footprint. */
  rubble(x, y, w, h) {
    if (!this.decalCtx) return;
    const g = this.decalCtx;
    for (let i = 0; i < (w * h) / 40; i++) {
      const px = x + hash2(i, x | 0, 9) * w, py = y + hash2(i, y | 0, 10) * h;
      if (!this.canDecal(px, py)) continue;
      g.fillStyle = i % 3 === 0 ? '#2a2a2d' : i % 3 === 1 ? '#504f50' : '#161616';
      g.fillRect(Math.round(px), Math.round(py), 2 + (i % 2), 1 + (i % 3 === 0 ? 1 : 0));
    }
    this.scorch(x + w / 2, y + h / 2, Math.min(12, Math.max(w, h) / 2));
  }

  // ------------------------------------------------------------ simulation

  update(dt) {
    this.time += dt;
    const ps = this.particles;
    let j = 0;
    for (let i = 0; i < ps.length; i++) {
      const p = ps[i];
      p.age += dt;
      if (p.age >= p.life) continue;
      if (p.vx !== undefined) {
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.z += p.vz * dt;
        if (p.kind === 'debris' || p.kind === 'spark') {
          p.vz -= 160 * dt;
          if (p.z < 0) { p.z = 0; p.vz *= -0.35; p.vx *= 0.6; p.vy *= 0.6; }
        } else if (p.kind === 'smoke') {
          p.vx += 2.5 * dt;
        }
      }
      ps[j++] = p;
    }
    ps.length = j;
  }

  // ------------------------------------------------------------ drawing

  /** Draw all particles in view. view = world-px camera rect, origin at ctx 0,0. */
  draw(ctx, view, viewerPlayer = 0) {
    const vx = view.x, vy = view.y, vw = view.w, vh = view.h;
    for (const p of this.particles) {
      const sx = Math.round(p.x - vx), sy = Math.round(p.y - vy - p.z);
      if (sx < -40 || sy < -60 || sx > vw + 40 || sy > vh + 40) continue;
      const t = p.age / p.life;
      switch (p.kind) {
        case 'boom': {
          const f = Math.min(p.frames.length - 1, Math.floor(t * p.frames.length));
          p.frames[f].draw(ctx, sx, sy);
          break;
        }
        case 'smoke': {
          ctx.globalAlpha = quantAlpha((1 - t) * 0.9);
          (t > 0.5 ? p.sprite2 : p.sprite).draw(ctx, sx, sy);
          ctx.globalAlpha = 1;
          break;
        }
        case 'fire': {
          ctx.fillStyle = FIRE[Math.max(1, Math.round(7 - t * 6))];
          ctx.fillRect(sx, sy, t < 0.5 ? 2 : 1, t < 0.5 ? 2 : 1);
          break;
        }
        case 'spark': {
          ctx.fillStyle = p.color || FIRE[Math.max(2, Math.round(7 - t * 5))];
          ctx.fillRect(sx, sy, 1, 1);
          break;
        }
        case 'debris': {
          ctx.fillStyle = '#0a0b10';
          ctx.fillRect(sx - 1, sy - 1, 3, 3);
          ctx.fillStyle = p.shade;
          ctx.fillRect(sx, sy, 1, 1);
          break;
        }
        case 'tracer':
          drawLine(ctx, sx, sy, Math.round(p.x1 - vx), Math.round(p.y1 - vy), p.color);
          break;
        case 'muzzle':
          drawMuzzle(ctx, sx, sy, p.angle, p.size);
          break;
        case 'ring': {
          const r = p.radius * (0.3 + t * 0.7);
          ctx.fillStyle = p.color;
          ctx.globalAlpha = quantAlpha(1 - t);
          const steps = Math.max(12, Math.round(r * 3));
          for (let k = 0; k < steps; k++) {
            const a = (k / steps) * Math.PI * 2;
            ctx.fillRect(Math.round(sx + Math.cos(a) * r), Math.round(sy + Math.sin(a) * r * 0.75), 1, 1);
          }
          ctx.globalAlpha = 1;
          break;
        }
        case 'text':
          if (p.owner !== null && p.owner !== viewerPlayer) break;
          this.font.draw(ctx, p.str, sx, sy, { color: p.color, align: 'center', shadow: true });
          break;
        default:
      }
    }
  }
}

/** Pixel line (Bresenham) with a bright head. */
export function drawLine(ctx, x0, y0, x1, y1, color) {
  const dx = Math.abs(x1 - x0), dy = -Math.abs(y1 - y0);
  const sx = x0 < x1 ? 1 : -1, sy = y0 < y1 ? 1 : -1;
  let err = dx + dy;
  ctx.fillStyle = color;
  let n = 0;
  while (n++ < 400) {
    ctx.fillRect(x0, y0, 1, 1);
    if (x0 === x1 && y0 === y1) break;
    const e2 = 2 * err;
    if (e2 >= dy) { err += dy; x0 += sx; }
    if (e2 <= dx) { err += dx; y0 += sy; }
  }
}

/** Star-shaped muzzle flash pointing along angle. */
export function drawMuzzle(ctx, x, y, angle, size = 1) {
  const c = Math.cos(angle), s = Math.sin(angle);
  ctx.fillStyle = '#fff6c0';
  ctx.fillRect(x - 1, y - 1, 3, 3);
  ctx.fillStyle = '#ffd050';
  for (let i = 1; i <= 2 + size; i++) ctx.fillRect(Math.round(x + c * i), Math.round(y + s * i), 1, 1);
  ctx.fillStyle = '#f08020';
  ctx.fillRect(Math.round(x - s * 2), Math.round(y + c * 2), 1, 1);
  ctx.fillRect(Math.round(x + s * 2), Math.round(y - c * 2), 1, 1);
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(x, y, 1, 1);
}
