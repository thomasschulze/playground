// Partikelsystem in Weltpixeln. Alles pixelig (Rechtecke), optional additiv leuchtend.
export class Particles {
  constructor() { this.list = []; }
  add(p) { this.list.push({ vx: 0, vy: 0, g: 0, life: 0.6, size: 1, color: '#fff', glow: false, drag: 0, shrink: true, delay: 0, ...p, max: p.life ?? 0.6 }); }
  burst(x, y, n, o = {}) {
    for (let i = 0; i < n; i++) {
      const a = (o.angle ?? Math.random() * Math.PI * 2) + (Math.random() - 0.5) * (o.spread ?? Math.PI * 2);
      const s = (o.speed ?? 60) * (0.4 + Math.random() * 0.8);
      this.add({ x: x + (Math.random() - 0.5) * (o.jitter ?? 4), y: y + (Math.random() - 0.5) * (o.jitter ?? 4), vx: Math.cos(a) * s, vy: Math.sin(a) * s - (o.up ?? 0), g: o.g ?? 180, life: (o.life ?? 0.5) * (0.6 + Math.random() * 0.8),
        size: o.size ?? (Math.random() < 0.3 ? 2 : 1), color: Array.isArray(o.color) ? o.color[Math.floor(Math.random() * o.color.length)] : (o.color ?? '#fff'), glow: !!o.glow, drag: o.drag ?? 1.5, delay: o.delay ?? 0 });
    }
  }
  update(dt) {
    const out = [];
    for (const p of this.list) {
      if (p.delay > 0) { p.delay -= dt; out.push(p); continue; }
      p.life -= dt;
      if (p.life <= 0) continue;
      p.vy += p.g * dt;
      const d = Math.max(0, 1 - p.drag * dt);
      p.vx *= d; p.vy *= (p.g ? 1 : d);
      p.x += p.vx * dt; p.y += p.vy * dt;
      if (p.floor !== undefined && p.y > p.floor) { p.y = p.floor; p.vy *= -0.3; p.vx *= 0.6; }
      out.push(p);
    }
    this.list = out;
    if (this.list.length > 1800) this.list.splice(0, this.list.length - 1800);
  }
  draw(ctx, camX, camY, visibleFn = null) {
    for (const p of this.list) {
      if (p.delay > 0) continue;
      const t = p.life / p.max;
      const s = p.shrink ? Math.max(1, Math.round(p.size * (0.4 + 0.6 * t))) : p.size;
      if (visibleFn && !visibleFn(p.x, p.y)) continue;
      ctx.globalAlpha = Math.min(1, t * 1.6);
      ctx.fillStyle = p.color;
      ctx.fillRect(Math.round(p.x - camX), Math.round(p.y - camY), s, s);
    }
    ctx.globalAlpha = 1;
  }
  get count() { return this.list.length; }
}
