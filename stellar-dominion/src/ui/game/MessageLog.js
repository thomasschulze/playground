// Fading message log in the lower left of the viewport: mission hints, warnings,
// objective updates and announcer subtitles.

const KIND_STYLE = {
  hint: { color: '#5fd6ea', life: 16 },
  objective: { color: '#f2b544', life: 12 },
  warning: { color: '#ec4a38', life: 10 },
  voice: { color: '#e8e2d0', life: 6 },
  info: { color: '#8a949e', life: 6 },
};
const MAX_MESSAGES = 5;
const WRAP_W = 300;

export class MessageLog {
  /** @param {object} font gfx pixel font */
  constructor(font) {
    this.font = font;
    this.messages = [];
  }

  /** Add a message; identical text within 3 s is merged. */
  add(text, kind = 'info') {
    const style = KIND_STYLE[kind] || KIND_STYLE.info;
    const dup = this.messages.find((m) => m.text === text);
    if (dup && style.life - dup.left < 3) return;
    if (dup) this.messages.splice(this.messages.indexOf(dup), 1);
    // a new tutorial hint supersedes the previous one
    if (kind === 'hint') for (const m of this.messages) if (m.kind === 'hint') m.left = Math.min(m.left, 1.5);
    this.messages.push({ text, kind, left: style.life, lines: this.font.wrap(text, WRAP_W) });
    while (this.messages.length > MAX_MESSAGES) this.messages.shift();
  }

  update(dt) {
    for (const m of this.messages) m.left -= dt;
    this.messages = this.messages.filter((m) => m.left > 0);
  }

  /** Draw bottom-up starting above y. */
  draw(ctx, x, bottom) {
    let y = bottom;
    for (let i = this.messages.length - 1; i >= 0; i--) {
      const m = this.messages[i];
      const style = KIND_STYLE[m.kind] || KIND_STYLE.info;
      const h = m.lines.length * 10 + 3;
      y -= h;
      const alpha = Math.min(1, Math.round(Math.min(1, m.left) * 4) / 4);
      ctx.globalAlpha = alpha;
      ctx.fillStyle = 'rgba(4,6,10,0.62)';
      let w = 0;
      for (const l of m.lines) w = Math.max(w, this.font.measure(l));
      ctx.fillRect(x - 3, y - 2, w + 6, h);
      ctx.fillStyle = style.color;
      ctx.fillRect(x - 3, y - 2, 1, h);
      m.lines.forEach((l, k) => this.font.draw(ctx, l, x, y + k * 10, { color: style.color, shadow: '#05070a' }));
      ctx.globalAlpha = 1;
      y -= 2;
    }
  }
}
