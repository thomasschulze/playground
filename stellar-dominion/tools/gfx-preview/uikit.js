// Dev preview: font, UI primitives, cursors, planets, starfield, explosion frames.
import { createGraphics } from '../../src/gfx/index.js';
const gfx = createGraphics();
const low = document.createElement('canvas');
low.width = 640; low.height = 360;
const g = low.getContext('2d');
g.imageSmoothingEnabled = false;
g.drawImage(gfx.starfield(640, 360, 4), 0, 0);
gfx.ui.panel(g, 8, 8, 300, 150);
gfx.ui.caption(g, 16, 14, 284, 'MISSIONSBRIEFING');
gfx.ui.panel(g, 14, 26, 288, 96, 'screen');
gfx.font.drawWrapped(g, 'Kommandant, unsere Landungsflotte hat den Orbit von KORRATH erreicht. Errichten Sie eine Basis, ernten Sie Xenit-Kristalle und vernichten Sie den Außenposten der Kael-Plünderer. Größe: 100% – Übung (!?) "Zitat" <ok> 0123456789 äöüß ÄÖÜ', 20, 30, 276, { color: '#5fd6ea' });
gfx.ui.button(g, 14, 128, 70, 18, 'STARTEN', 'normal');
gfx.ui.button(g, 88, 128, 70, 18, 'ZURÜCK', 'hover');
gfx.ui.button(g, 162, 128, 70, 18, 'AKTIV', 'active');
gfx.ui.button(g, 236, 128, 66, 18, 'GESPERRT', 'disabled');
gfx.ui.bar(g, 14, 150, 140, 5, 0.7, gfx.palette.green);
gfx.ui.bar(g, 160, 150, 140, 5, 0.3, gfx.palette.red);
gfx.font.draw(g, 'STELLAR DOMINION', 320, 14, { color: '#f2b544', scale: 2, shadow: '#3a2008' });
gfx.font.draw(g, 'Die Eroberung der Randwelten', 322, 36, { color: '#e8e2d0', shadow: true });
const biomes = ['desert', 'ice', 'jungle', 'moon', 'lava', 'toxic', 'ashen'];
biomes.forEach((b, i) => {
  const p = gfx.planet(b, i === 0 ? 72 : 44, 0.6);
  g.drawImage(p, 320 + (i % 4) * 78, 52 + Math.floor(i / 4) * 86);
});
const kinds = ['default', 'select', 'move', 'attack', 'enter', 'deploy', 'harvest', 'sell', 'repair', 'nope', 'place', 'scroll-n', 'scroll-ne', 'scroll-e', 'scroll-sw'];
kinds.forEach((k, i) => { gfx.ui.cursor(g, k, 20 + i * 22, 180, 0.1); });
let x = 10;
for (const s of [1, 2, 3, 4]) {
  const fr = gfx.explosionFrames(s);
  for (let f = 0; f < fr.length; f += (s > 2 ? 2 : 1)) { fr[f].draw(g, x + fr[f].ox, 240 + (s > 2 ? 20 : 0)); x += fr[f].canvas.width - 4; if (x > 600) { x = 10; } }
}
const c = document.getElementById('c'); c.width = 1280; c.height = 720;
const o = c.getContext('2d'); o.imageSmoothingEnabled = false; o.drawImage(low, 0, 0, 1280, 720);
window.__done = true;
