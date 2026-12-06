// Animated space backdrop: a prerendered nebula starfield (gfx) plus drifting parallax
// stars and twinkles drawn as single pixels.

import { SCREEN_W, SCREEN_H } from '../../data/constants.js';

const STAR_COLORS = ['#ffffff', '#cfe0ff', '#ffe2b8', '#9fb8e8'];

export class Backdrop {
  /**
   * @param {object} gfx graphics facade
   * @param {{seed?:number, tint?:string, drift?:number, stars?:number}} [opts]
   */
  constructor(gfx, { seed = 7, tint = '#3a1c5a', drift = 4, stars = 90 } = {}) {
    this.base = gfx.starfield(SCREEN_W, SCREEN_H, seed, tint);
    this.drift = drift;
    let s = seed * 9301 + 49297;
    const rnd = () => ((s = (s * 9301 + 49297) % 233280) / 233280);
    this.stars = Array.from({ length: stars }, () => ({
      x: rnd() * SCREEN_W,
      y: rnd() * SCREEN_H,
      depth: 0.2 + rnd() * 0.8,
      color: STAR_COLORS[Math.floor(rnd() * STAR_COLORS.length)],
      phase: rnd() * 10,
    }));
    this.time = 0;
  }

  update(dt) {
    this.time += dt;
    for (const st of this.stars) {
      st.x -= this.drift * st.depth * dt;
      if (st.x < 0) st.x += SCREEN_W;
    }
  }

  draw(ctx) {
    ctx.drawImage(this.base, 0, 0);
    for (const st of this.stars) {
      const tw = Math.sin(this.time * 2.2 + st.phase);
      if (tw < -0.85) continue;
      ctx.fillStyle = st.color;
      ctx.globalAlpha = 0.35 + st.depth * 0.65;
      ctx.fillRect(Math.floor(st.x), Math.floor(st.y), 1, 1);
      if (st.depth > 0.93 && tw > 0.6) {
        ctx.globalAlpha *= 0.5;
        ctx.fillRect(Math.floor(st.x) - 1, Math.floor(st.y), 3, 1);
        ctx.fillRect(Math.floor(st.x), Math.floor(st.y) - 1, 1, 3);
      }
    }
    ctx.globalAlpha = 1;
  }
}
