// Sci-fi military UI primitives: beveled gunmetal plates, inset screens, buttons,
// LED bars and pixel-art mouse cursors. Stateless – everything draws immediately.

import { UI_COLORS as C } from './palette.js';

export class UiPainter {
  constructor(font) {
    this.font = font;
  }

  /** style: 'plate' | 'inset' | 'screen' | 'header' | 'dark' */
  panel(ctx, x, y, w, h, style = 'plate') {
    x = Math.round(x); y = Math.round(y); w = Math.round(w); h = Math.round(h);
    if (style === 'screen' || style === 'inset') {
      ctx.fillStyle = C.edgeDark;
      ctx.fillRect(x, y, w, h);
      ctx.fillStyle = style === 'screen' ? C.screen : C.plateDark;
      ctx.fillRect(x + 1, y + 1, w - 2, h - 2);
      if (style === 'screen') {
        ctx.fillStyle = C.screenLine;
        for (let yy = y + 2; yy < y + h - 1; yy += 2) ctx.fillRect(x + 1, yy, w - 2, 1);
      }
      ctx.fillStyle = C.plateLight;
      ctx.fillRect(x + 1, y + h - 1, w - 1, 1);
      ctx.fillRect(x + w - 1, y + 1, 1, h - 1);
      return;
    }
    const fill = style === 'header' ? C.plateMid : style === 'dark' ? C.plateDark : C.plate;
    ctx.fillStyle = C.edgeDark;
    ctx.fillRect(x, y, w, h);
    ctx.fillStyle = fill;
    ctx.fillRect(x + 1, y + 1, w - 2, h - 2);
    // subtle brushed lines
    ctx.fillStyle = 'rgba(255,255,255,0.025)';
    for (let yy = y + 3; yy < y + h - 2; yy += 3) ctx.fillRect(x + 2, yy, w - 4, 1);
    ctx.fillStyle = C.edgeLight;
    ctx.fillRect(x + 1, y + 1, w - 2, 1);
    ctx.fillRect(x + 1, y + 1, 1, h - 2);
    ctx.fillStyle = '#12161c';
    ctx.fillRect(x + 1, y + h - 2, w - 2, 1);
    ctx.fillRect(x + w - 2, y + 1, 1, h - 2);
    if (w >= 16 && h >= 12) {
      for (const [rx, ry] of [[x + 3, y + 3], [x + w - 5, y + 3], [x + 3, y + h - 5], [x + w - 5, y + h - 5]]) {
        ctx.fillStyle = C.edgeDark;
        ctx.fillRect(rx, ry, 2, 2);
        ctx.fillStyle = C.edgeLight;
        ctx.fillRect(rx, ry, 1, 1);
      }
    }
  }

  /** state: 'normal' | 'hover' | 'pressed' | 'disabled' | 'active' */
  button(ctx, x, y, w, h, label, state = 'normal', opts = {}) {
    x = Math.round(x); y = Math.round(y);
    const pressed = state === 'pressed' || state === 'active';
    ctx.fillStyle = C.edgeDark;
    ctx.fillRect(x, y, w, h);
    ctx.fillStyle = state === 'hover' ? C.plateLight : state === 'active' ? '#3a3020' : state === 'disabled' ? C.plateDark : C.plateMid;
    ctx.fillRect(x + 1, y + 1, w - 2, h - 2);
    ctx.fillStyle = pressed ? '#0e1116' : C.edgeLight;
    ctx.fillRect(x + 1, y + 1, w - 2, 1);
    ctx.fillRect(x + 1, y + 1, 1, h - 2);
    ctx.fillStyle = pressed ? C.edgeLight : '#12161c';
    ctx.fillRect(x + 1, y + h - 2, w - 2, 1);
    ctx.fillRect(x + w - 2, y + 1, 1, h - 2);
    if (state === 'active') {
      ctx.fillStyle = C.amber;
      ctx.fillRect(x + 2, y + h - 3, w - 4, 1);
    }
    if (label) {
      const color = opts.color || (state === 'disabled' ? C.grey : state === 'hover' || state === 'active' ? C.white : C.amber);
      const ty = y + Math.floor((h - 7) / 2) + (pressed ? 1 : 0);
      this.font.draw(ctx, label, x + Math.floor(w / 2) + (pressed ? 1 : 0), ty, { color, align: 'center', shadow: '#05070a', scale: opts.scale || 1 });
    }
  }

  /** Segmented LED bar. ratio 0..1. */
  bar(ctx, x, y, w, h, ratio, color = C.green, opts = {}) {
    ctx.fillStyle = C.edgeDark;
    ctx.fillRect(x, y, w, h);
    ctx.fillStyle = '#0b0f12';
    ctx.fillRect(x + 1, y + 1, w - 2, h - 2);
    const inner = w - 2;
    const fill = Math.round(inner * Math.max(0, Math.min(1, ratio)));
    ctx.fillStyle = color;
    ctx.fillRect(x + 1, y + 1, fill, h - 2);
    ctx.fillStyle = 'rgba(255,255,255,0.3)';
    ctx.fillRect(x + 1, y + 1, fill, 1);
    const seg = opts.segment ?? 3;
    if (seg > 0) {
      ctx.fillStyle = 'rgba(0,0,0,0.55)';
      for (let i = seg; i < inner; i += seg + 1) ctx.fillRect(x + 1 + i, y + 1, 1, h - 2);
    }
  }

  /** Vertical LED bar (e.g. power meter). */
  vbar(ctx, x, y, w, h, ratio, color = C.green, marker = null) {
    ctx.fillStyle = C.edgeDark;
    ctx.fillRect(x, y, w, h);
    ctx.fillStyle = '#0b0f12';
    ctx.fillRect(x + 1, y + 1, w - 2, h - 2);
    const inner = h - 2;
    const fill = Math.round(inner * Math.max(0, Math.min(1, ratio)));
    ctx.fillStyle = color;
    ctx.fillRect(x + 1, y + 1 + inner - fill, w - 2, fill);
    ctx.fillStyle = 'rgba(0,0,0,0.5)';
    for (let i = 2; i < inner; i += 3) ctx.fillRect(x + 1, y + 1 + i, w - 2, 1);
    if (marker !== null) {
      const my = y + 1 + inner - Math.round(inner * Math.max(0, Math.min(1, marker)));
      ctx.fillStyle = C.white;
      ctx.fillRect(x - 1, my, w + 2, 1);
    }
  }

  /** Small amber caption with a rule line, used for panel headers. */
  caption(ctx, x, y, w, text) {
    this.font.draw(ctx, text, x, y, { color: C.amber, shadow: '#05070a' });
    const tw = this.font.measure(text) + 3;
    ctx.fillStyle = C.amberDark;
    ctx.fillRect(x + tw, y + 4, Math.max(0, w - tw), 1);
  }

  /**
   * Pixel cursor with its hotspot at (x, y). t = time in seconds for animation.
   * kinds: default, select, move, attack, enter, deploy, harvest, sell, repair, nope, place,
   *        scroll-n, scroll-ne, scroll-e, scroll-se, scroll-s, scroll-sw, scroll-w, scroll-nw
   */
  cursor(ctx, kind, x, y, t = 0) {
    x = Math.round(x); y = Math.round(y);
    const px = (dx, dy, col, w = 1, h = 1) => { ctx.fillStyle = col; ctx.fillRect(x + dx, y + dy, w, h); };
    const K = '#05060a';
    const pulse = Math.floor(t * 6) % 2;
    if (kind.startsWith('scroll-')) {
      drawScrollArrow(ctx, kind.slice(7), x, y, pulse);
      return;
    }
    switch (kind) {
      case 'move': {
        const r = 5 + pulse;
        for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
          for (let i = 2; i <= r; i++) { px(dx * i - (dy ? 1 : 0), dy * i - (dx ? 1 : 0), K, dy ? 3 : 1, dx ? 3 : 1); }
        }
        for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) for (let i = 2; i <= r; i++) px(dx * i, dy * i, C.green);
        px(0, 0, C.white);
        break;
      }
      case 'attack': {
        const r = 6 - pulse;
        ring(ctx, x, y, r + 1, K);
        ring(ctx, x, y, r, C.red);
        for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
          px(dx * (r - 2), dy * (r - 2), C.red); px(dx * (r + 2), dy * (r + 2), C.red); px(dx * (r + 3), dy * (r + 3), C.red);
        }
        px(0, 0, C.white);
        break;
      }
      case 'select': {
        const s = 6 + pulse;
        for (const [sx, sy] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
          px(sx * s - (sx > 0 ? 2 : 0), sy * s, C.green, 3, 1);
          px(sx * s, sy * s - (sy > 0 ? 2 : 0), C.green, 1, 3);
        }
        px(0, 0, C.white);
        break;
      }
      case 'enter': {
        const o = 6 - pulse;
        for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
          const bx = dx * o, by = dy * o;
          px(bx, by, C.cyan);
          px(bx + dx, by + dy, C.cyan); px(bx + dx * 2, by + dy * 2, C.cyan);
          px(bx + dx + dy, by + dy + dx, C.cyan); px(bx + dx - dy, by + dy - dx, C.cyan);
        }
        px(0, 0, C.white);
        break;
      }
      case 'deploy': {
        const o = 3 + pulse;
        for (const [dx, dy] of [[1, 1], [-1, 1], [1, -1], [-1, -1]]) {
          for (let i = 0; i < 4; i++) px(dx * (o + i), dy * (o + i), C.yellow);
          px(dx * (o + 3) - dx, dy * (o + 3), C.yellow); px(dx * (o + 3), dy * (o + 3) - dy, C.yellow);
        }
        px(-1, -1, C.white, 3, 3);
        break;
      }
      case 'harvest': {
        px(-3, -6, K, 7, 10);
        px(-2, -5, '#46d0e0', 5, 8);
        px(-1, -6, '#a2f2f8', 2, 2);
        px(1, -4, '#1aa0b8', 1, 6);
        px(-2, 3, K, 5, 1);
        px(0, 0, C.white);
        break;
      }
      case 'sell':
        drawGlyphCursor(ctx, this.font, '$', x, y, C.yellow, pulse);
        break;
      case 'repair':
        drawGlyphCursor(ctx, this.font, '+', x, y, C.green, pulse);
        break;
      case 'nope':
        ring(ctx, x, y, 6, K);
        ring(ctx, x, y, 5, C.red);
        for (let i = -3; i <= 3; i++) px(i, -i, C.red);
        break;
      case 'place':
        px(-1, -1, K, 3, 3); px(0, 0, C.yellow);
        break;
      default:
        drawArrow(ctx, x, y);
    }
  }
}

const ARROW = [
  'K.........',
  'KK........',
  'KWK.......',
  'KWWK......',
  'KWWWK.....',
  'KWWWWK....',
  'KWWWWWK...',
  'KWWWWWWK..',
  'KWWWWWWWK.',
  'KWWWWYYYYK',
  'KWWKWK....',
  'KWK.KWK...',
  'KK..KWK...',
  'K....KWK..',
  '.....KWK..',
  '......K...',
];

function drawArrow(ctx, x, y) {
  const col = { K: '#05060a', W: '#e8ecf0', Y: '#f2b544' };
  ARROW.forEach((row, j) => {
    for (let i = 0; i < row.length; i++) {
      const c = col[row[i]];
      if (!c) continue;
      ctx.fillStyle = c;
      ctx.fillRect(x + i, y + j, 1, 1);
    }
  });
  ctx.fillStyle = '#9aa4ae';
  ctx.fillRect(x + 1, y + 8, 1, 1);
}

function ring(ctx, x, y, r, color) {
  ctx.fillStyle = color;
  const steps = Math.max(16, r * 8);
  for (let k = 0; k < steps; k++) {
    const a = (k / steps) * Math.PI * 2;
    ctx.fillRect(Math.round(x + Math.cos(a) * r), Math.round(y + Math.sin(a) * r), 1, 1);
  }
}

function drawGlyphCursor(ctx, font, glyph, x, y, color, pulse) {
  ctx.fillStyle = '#05060a';
  ctx.fillRect(x - 5, y - 6, 11, 13);
  ctx.fillStyle = pulse ? '#2f3842' : '#232a33';
  ctx.fillRect(x - 4, y - 5, 9, 11);
  font.draw(ctx, glyph, x, y - 3, { color, align: 'center' });
}

const DIRS = { n: [0, -1], ne: [1, -1], e: [1, 0], se: [1, 1], s: [0, 1], sw: [-1, 1], w: [-1, 0], nw: [-1, -1] };

function drawScrollArrow(ctx, dir, x, y, pulse) {
  const [dx, dy] = DIRS[dir] || DIRS.n;
  const len = Math.hypot(dx, dy);
  const ux = dx / len, uy = dy / len;
  const off = pulse;
  for (let layer = 0; layer < 2; layer++) {
    ctx.fillStyle = layer ? '#f2b544' : '#05060a';
    for (let i = 0; i < 7; i++) {
      const half = Math.max(0, 6 - i) * 0.6;
      for (let j = -Math.round(half); j <= Math.round(half); j++) {
        const px = Math.round(x + ux * (i + off) - uy * j);
        const py = Math.round(y + uy * (i + off) + ux * j);
        if (layer) ctx.fillRect(px, py, 1, 1);
        else ctx.fillRect(px - 1, py - 1, 3, 3);
      }
    }
  }
}
