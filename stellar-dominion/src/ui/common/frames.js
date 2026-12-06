// Shared drawing helpers for menu screens: framed windows with a header strip,
// dimming overlays and wrapped body text.
import { SCREEN_W, SCREEN_H } from '../../data/constants.js';

/** Dark translucent full-screen dim (for modal overlays). */
export function dimScreen(ctx, alpha = 0.6) {
  ctx.fillStyle = `rgba(4,5,8,${alpha})`;
  ctx.fillRect(0, 0, SCREEN_W, SCREEN_H);
}

/**
 * Framed window: plate border with a header caption bar.
 * @returns {{x:number,y:number,w:number,h:number}} inner content rectangle
 */
export function drawWindow(ctx, gfx, x, y, w, h, title) {
  gfx.ui.panel(ctx, x, y, w, h, 'plate');
  gfx.ui.panel(ctx, x + 4, y + 4, w - 8, 16, 'header');
  gfx.font.draw(ctx, title, x + w / 2, y + 8, { color: gfx.palette.amber, align: 'center', shadow: '#05070a' });
  gfx.ui.panel(ctx, x + 4, y + 22, w - 8, h - 26, 'inset');
  return { x: x + 10, y: y + 28, w: w - 20, h: h - 36 };
}

/** Draw a short centred heading in amber with a rule underneath. */
export function drawHeading(ctx, gfx, text, cx, y, scale = 2) {
  gfx.font.draw(ctx, text, cx, y, { color: gfx.palette.amber, align: 'center', shadow: '#05070a', scale });
  const w = gfx.font.measure(text, scale);
  ctx.fillStyle = gfx.palette.amberDark;
  ctx.fillRect(Math.round(cx - w / 2), y + 9 * scale + 2, w, 1);
}

/** Format seconds as m:ss or h:mm:ss. */
export function formatTime(seconds) {
  const s = Math.max(0, Math.floor(seconds));
  const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), r = s % 60;
  const mm = h ? String(m).padStart(2, '0') : String(m);
  return (h ? h + ':' : '') + mm + ':' + String(r).padStart(2, '0');
}

/** Thousands separator in German style (12.400). */
export function formatNumber(n) {
  return String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, '.');
}

/** 1-px pixel circle outline (midpoint algorithm). */
export function drawPixelCircle(ctx, cx, cy, r, color) {
  ctx.fillStyle = color;
  cx = Math.round(cx); cy = Math.round(cy); r = Math.round(r);
  let x = r, y = 0, err = 1 - r;
  while (x >= y) {
    for (const [dx, dy] of [[x, y], [y, x], [-y, x], [-x, y], [-x, -y], [-y, -x], [y, -x], [x, -y]]) ctx.fillRect(cx + dx, cy + dy, 1, 1);
    y++;
    if (err < 0) err += 2 * y + 1;
    else { x--; err += 2 * (y - x) + 1; }
  }
}

/** Dashed pixel line; `offset` animates the dash pattern. */
export function drawDashedLine(ctx, x0, y0, x1, y1, color, dash = 3, gap = 3, offset = 0) {
  const len = Math.hypot(x1 - x0, y1 - y0);
  const steps = Math.max(1, Math.round(len));
  ctx.fillStyle = color;
  const period = dash + gap;
  for (let i = 0; i <= steps; i++) {
    if (((i + Math.floor(offset)) % period + period) % period >= dash) continue;
    const t = i / steps;
    ctx.fillRect(Math.round(x0 + (x1 - x0) * t), Math.round(y0 + (y1 - y0) * t), 1, 1);
  }
}

/** Corner brackets around a rectangle (selection / target marker). */
export function drawCornerBrackets(ctx, x, y, w, h, color, len = 5) {
  x = Math.round(x); y = Math.round(y); w = Math.round(w); h = Math.round(h);
  ctx.fillStyle = color;
  ctx.fillRect(x, y, len, 1); ctx.fillRect(x, y, 1, len);
  ctx.fillRect(x + w - len, y, len, 1); ctx.fillRect(x + w - 1, y, 1, len);
  ctx.fillRect(x, y + h - 1, len, 1); ctx.fillRect(x, y + h - len, 1, len);
  ctx.fillRect(x + w - len, y + h - 1, len, 1); ctx.fillRect(x + w - 1, y + h - len, 1, len);
}
