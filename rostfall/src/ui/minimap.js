import { TILE_DEFS, T } from '../data/tiles.js';

const COL = {
  floor: '#4a4e5a', wall: '#1c1f28', water: '#24465e', grass: '#3d5a34', door: '#a07a3a', stairs: '#e8c050', tech: '#3a5a6a',
};
const tileColor = (t) => {
  if (t === T.GRAS || t === T.ERDE) return COL.grass;
  if (t === T.WASSER) return COL.water;
  if (t === T.TUER) return COL.door;
  if (t === T.TREPPE_AB || t === T.TREPPE_AUF || t === T.AUSGANG) return COL.stairs;
  if (t === T.TECHBODEN || t === T.FLIESEN || t === T.GITTERROST) return COL.tech;
  return TILE_DEFS[t].walk ? COL.floor : COL.wall;
};

/** Zeichnet erkundete Felder, Treppen, Gegner in Sicht, NPCs und den Spieler. 1 Pixel pro Feld, hochskaliert. */
export class Minimap {
  constructor(canvas) { this.cv = canvas; this.ctx = canvas.getContext('2d'); this.base = document.createElement('canvas'); this.levelId = null; this.known = 0; }
  draw(level, player) {
    if (!level) return;
    const { w, h } = level;
    if (this.levelId !== level.id || this.base.width !== w) { this.levelId = level.id; this.base.width = w; this.base.height = h; this.known = -1; this.baseImg = this.base.getContext('2d').createImageData(w, h); }
    let count = 0; for (let i = 0; i < level.explored.length; i++) if (level.explored[i]) count++;
    if (count !== this.known) {
      this.known = count;
      const d = this.baseImg.data;
      for (let i = 0; i < w * h; i++) {
        const o = i * 4;
        if (!level.explored[i]) { d[o + 3] = 0; continue; }
        const c = tileColor(level.tiles[i]);
        d[o] = parseInt(c.slice(1, 3), 16); d[o + 1] = parseInt(c.slice(3, 5), 16); d[o + 2] = parseInt(c.slice(5, 7), 16); d[o + 3] = level.visible[i] ? 255 : 200;
      }
      this.base.getContext('2d').putImageData(this.baseImg, 0, 0);
    }
    const cv = this.cv, x = this.ctx, S = Math.max(1, Math.floor(Math.min(cv.width / w, cv.height / h)));
    x.clearRect(0, 0, cv.width, cv.height); x.imageSmoothingEnabled = false;
    const ox = Math.floor((cv.width - w * S) / 2), oy = Math.floor((cv.height - h * S) / 2);
    x.fillStyle = 'rgba(6,8,12,0.85)'; x.fillRect(0, 0, cv.width, cv.height);
    x.drawImage(this.base, ox, oy, w * S, h * S);
    const dot = (px, py, col, s = S) => { x.fillStyle = col; x.fillRect(ox + px * S - (s - S) / 2, oy + py * S - (s - S) / 2, s, s); };
    for (const a of level.actors) {
      if (a.kind === 'player') continue;
      if (a.kind === 'npc' && level.explored[a.y * w + a.x]) dot(a.x, a.y, '#6ae0a8', S + 1);
      else if (a.kind === 'enemy' && level.visible[a.y * w + a.x]) dot(a.x, a.y, '#ff5a4a', S + 1);
    }
    for (const g of level.items) if (level.visible[g.y * w + g.x]) dot(g.x, g.y, '#ffd24a');
    dot(player.x, player.y, '#ffffff', S + 2);
  }
}
