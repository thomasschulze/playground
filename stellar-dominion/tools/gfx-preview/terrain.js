// Dev preview: terrain of all 7 biomes (crop of each map at 1:1, with crystals and liquids).
import { createGraphics } from '../../src/gfx/index.js';
import { mockWorld } from './mockWorld.js';

const gfx = createGraphics();
const biomes = ['desert', 'ice', 'jungle', 'moon', 'lava', 'toxic', 'ashen'];
const CW = 400, CH = 240;
const c = document.getElementById('c');
c.width = CW * 2 + 6; c.height = Math.ceil(biomes.length / 2) * (CH + 6);
const g = c.getContext('2d');
g.imageSmoothingEnabled = false;
const times = {};
biomes.forEach((b, i) => {
  const world = mockWorld(b, 48, 48, 11 + i);
  world.players[0].fog = null;
  const t0 = performance.now();
  const wr = gfx.createWorldRenderer(world);
  times[b] = Math.round(performance.now() - t0);
  const x = (i % 2) * (CW + 6), y = Math.floor(i / 2) * (CH + 6);
  g.save();
  g.translate(x, y);
  g.beginPath(); g.rect(0, 0, CW, CH); g.clip();
  wr.draw(g, { x: 18 * 24, y: 8 * 24, w: CW, h: CH }, { player: 0, time: 0.5 });
  gfx.font.draw(g, b.toUpperCase(), 6, 6, { color: '#f2b544', shadow: true });
  g.restore();
});
window.__result = times;
window.__done = true;
