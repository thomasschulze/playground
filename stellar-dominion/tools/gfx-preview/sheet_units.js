// Dev preview: unit & building sprite sheets (scaled 3x nearest-neighbour for inspection).
import { SpriteBank } from '../../src/gfx/sprites/SpriteBank.js';
import { BUILDINGS } from '../../src/data/buildings.js';

const bank = new SpriteBank();
const S = 3;
const W = 1280, H = 4500;
const c = document.getElementById('c');
c.width = W; c.height = H;
const out = c.getContext('2d');
out.imageSmoothingEnabled = false;
const low = document.createElement('canvas');
low.width = W / S; low.height = H / S;
const g = low.getContext('2d');
g.imageSmoothingEnabled = false;
g.fillStyle = '#9c6a3a'; g.fillRect(0, 0, low.width, low.height);
for (let y = 0; y < low.height; y += 24) for (let x = 0; x < low.width; x += 24) {
  g.fillStyle = (x / 24 + y / 24) % 2 ? '#a4713e' : '#9c6a3a'; g.fillRect(x, y, 24, 24);
}
let y = 14;
const types = ['tank', 'heavytank', 'scout', 'artillery', 'harvester', 'mcv', 'gunship'];
for (const team of ['blue', 'red']) {
  for (const t of types) {
    for (let f = 0; f < 16; f++) {
      const x = 14 + f * 26;
      const spr = bank.vehicle(t, team, f, 0, t === 'harvester' ? 3 : 0);
      spr.draw(g, x, y);
      if (bank.hasTurret(t)) bank.turret(t, team, (f + 2) % 16).draw(g, x, y - bank.turretLift(t));
    }
    y += 26;
  }
}
for (const team of ['blue', 'red']) {
  for (const t of ['infantry', 'rocketeer', 'engineer']) {
    for (let d = 0; d < 8; d++) for (let fr = 0; fr < 6; fr++) {
      bank.infantry(t, team, d, fr).draw(g, 8 + (d * 6 + fr) * 8.5, y);
    }
    y += 14;
  }
}
y += 6;
bank.vehicle('dropship', 'blue', 12, 1).draw(g, 40, y + 20);
bank.vehicle('dropship', 'blue', 0, 1).draw(g, 110, y + 20);
for (let f = 0; f < 4; f++) bank.beastHead(f).draw(g, 170 + f * 30, y + 14);
for (let f = 0; f < 4; f++) bank.beastMound(f).draw(g, 300 + f * 30, y + 14);
y += 50;
let x = 4;
const order = ['cyard', 'power', 'refinery', 'barracks', 'factory', 'radar', 'silo', 'turret', 'rturret', 'techcenter', 'hangar', 'repairpad', 'citadel'];
let rowH = 0;
for (const variant of [{}, { damaged: true }, { powered: false }]) {
  x = 4; rowH = 0;
  for (const t of order) {
    const def = BUILDINGS[t];
    const spr = bank.building(t, variant.damaged ? 'red' : 'blue', variant);
    if (x + spr.canvas.width > low.width) { x = 4; y += rowH + 4; rowH = 0; }
    spr.draw(g, x + spr.ox, y + spr.oy);
    const meta = spr.meta;
    if (meta.anchors.head) bank.head(t, 'blue', 3).draw(g, x + meta.anchors.head[0].x, y + meta.anchors.head[0].y);
    if (meta.anchors.dish) bank.head('radar', 'blue', 5).draw(g, x + meta.anchors.dish[0].x, y + meta.anchors.dish[0].y);
    x += spr.canvas.width + 2; rowH = Math.max(rowH, spr.canvas.height);
    void def;
  }
  y += rowH + 6;
}
x = 4;
for (let m = 0; m < 16; m++) { bank.wall('blue', m).draw(g, x + 4, y + 14); x += 30; }
y += 40;
x = 6;
for (const key of ['cyan', 'amber', 'magenta', 'gold', 'lime', 'violet']) {
  for (let l = 1; l <= 3; l++) for (let v = 0; v < 2; v++) { bank.crystal(key, l, v).draw(g, x, y + 10); x += 26; }
  bank.spring(key).draw(g, x, y + 10); x += 30;
  if (x > 360) { x = 6; y += 40; }
}
y += 40; x = 10;
for (const s of [1, 2, 3, 4]) {
  const frames = bank.explosion(s);
  frames.forEach((fr) => { fr.draw(g, x + fr.ox, y + 30); x += fr.canvas.width; });
  x = 10; y += 2 * (bank.explosion(s)[0].canvas.height / 2) + 8;
}
out.drawImage(low, 0, 0, W, H);
window.__done = true;
