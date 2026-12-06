// 64×40 sidebar build icons: the unit / structure sprite on a framed tech backdrop.

import { BUILDINGS } from '../data/buildings.js';
import { UNITS } from '../data/units.js';
import { createCanvas, context2d } from './core/canvas.js';
import { bayer } from './core/noise.js';

export const ICON_W = 64;
export const ICON_H = 40;

function contentBox(canvas) {
  const g = context2d(canvas);
  const d = g.getImageData(0, 0, canvas.width, canvas.height).data;
  let x0 = canvas.width, y0 = canvas.height, x1 = -1, y1 = -1;
  for (let y = 0; y < canvas.height; y++) for (let x = 0; x < canvas.width; x++) {
    if (d[(y * canvas.width + x) * 4 + 3] > 120) {
      if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y;
    }
  }
  return x1 < 0 ? { x: 0, y: 0, w: canvas.width, h: canvas.height } : { x: x0, y: y0, w: x1 - x0 + 1, h: y1 - y0 + 1 };
}

function backdrop(g) {
  for (let y = 0; y < ICON_H; y++) {
    for (let x = 0; x < ICON_W; x++) {
      const t = y / ICON_H;
      const v = 18 + Math.round((1 - t) * 14 + (bayer(x, y) - 0.5) * 6) - (y % 2 ? 3 : 0);
      g.fillStyle = `rgb(${v - 4},${v + 6},${v + 12})`;
      g.fillRect(x, y, 1, 1);
    }
  }
  g.fillStyle = 'rgba(95,214,234,0.10)';
  for (let x = 0; x < ICON_W; x += 8) g.fillRect(x, 0, 1, ICON_H);
  for (let y = 0; y < ICON_H; y += 8) g.fillRect(0, y, ICON_W, 1);
}

function frame(g) {
  g.fillStyle = '#6d7b88';
  g.fillRect(0, 0, ICON_W, 1); g.fillRect(0, 0, 1, ICON_H);
  g.fillStyle = '#080a0e';
  g.fillRect(0, ICON_H - 1, ICON_W, 1); g.fillRect(ICON_W - 1, 0, 1, ICON_H);
}

/** Render an icon for a unit or structure type. */
export function renderIcon(sprites, item, team = 'blue') {
  const c = createCanvas(ICON_W, ICON_H);
  const g = context2d(c);
  backdrop(g);
  let spr;
  if (BUILDINGS[item]) {
    if (BUILDINGS[item].wall) spr = sprites.wall(team, 2 | 8);
    else spr = sprites.building(item, team, {});
    const head = spr && spr.meta && spr.meta.anchors && (spr.meta.anchors.head || spr.meta.anchors.dish);
    if (head) {
      const tmp = createCanvas(spr.canvas.width, spr.canvas.height);
      const tg = context2d(tmp);
      tg.drawImage(spr.canvas, 0, 0);
      const a = head[0];
      sprites.head(spr.meta.anchors.dish ? 'radar' : item, team, 6).draw(tg, a.x, a.y);
      spr = { canvas: tmp };
    }
  } else if (UNITS[item]) {
    const def = UNITS[item];
    if (def.move === 'foot') {
      const tmp = createCanvas(30, 26);
      const tg = context2d(tmp);
      const offs = def.squad >= 3 ? [[8, 9], [20, 10], [14, 17]] : def.squad === 2 ? [[10, 12], [20, 14]] : [[15, 14]];
      for (const [x, y] of offs) sprites.infantry(item, team, 3, 5).draw(tg, x, y);
      spr = { canvas: tmp };
    } else {
      const tmp = createCanvas(48, 48);
      const tg = context2d(tmp);
      sprites.vehicle(item, team, 6, 0, item === 'harvester' ? 2 : 0).draw(tg, 24, 26);
      if (sprites.hasTurret(item)) sprites.turret(item, team, 6).draw(tg, 24, 26 - sprites.turretLift(item));
      spr = { canvas: tmp };
    }
  }
  if (spr && spr.canvas) {
    const box = contentBox(spr.canvas);
    const maxW = ICON_W - 6, maxH = ICON_H - 6;
    let scale = Math.min(maxW / box.w, maxH / box.h);
    if (scale >= 1) scale = Math.min(3, Math.floor(scale));
    const dw = Math.round(box.w * scale), dh = Math.round(box.h * scale);
    const dx = Math.round((ICON_W - dw) / 2), dy = Math.round((ICON_H - dh) / 2) + 1;
    g.imageSmoothingEnabled = scale < 1;
    if (scale < 1) g.imageSmoothingQuality = 'high';
    g.drawImage(spr.canvas, box.x, box.y, box.w, box.h, dx, dy, dw, dh);
    g.imageSmoothingEnabled = false;
  }
  frame(g);
  return c;
}
