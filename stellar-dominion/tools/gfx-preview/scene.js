// Dev preview: an in-game composition rendered by WorldRenderer at 640×360 (scaled ×2).
import { createGraphics } from '../../src/gfx/index.js';
import { mockWorld } from './mockWorld.js';

const biome = (location.hash || '#desert').slice(1).split(',')[0];
const perf = location.hash.includes('perf');
const gfx = createGraphics();
const t0 = performance.now();
const world = mockWorld(biome, 64, 64, 5);

// base
world.addBuilding('cyard', 0, 6, 7);
world.addBuilding('power', 0, 10, 6);
world.addBuilding('power', 0, 10, 9, { hp: 180 });
world.addBuilding('refinery', 0, 13, 8);
world.addBuilding('barracks', 0, 6, 11);
world.addBuilding('factory', 0, 9, 12);
world.addBuilding('radar', 0, 14, 12);
world.addBuilding('silo', 0, 13, 6);
world.addBuilding('turret', 0, 17, 10, { turretFacing: 0.3 });
world.addBuilding('rturret', 0, 17, 13, { turretFacing: 0.8, fireFlash: 0.05 });
world.addBuilding('repairpad', 0, 4, 14);
world.addBuilding('techcenter', 0, 12, 15, { buildProgress: 0.55 });
for (let i = 0; i < 4; i++) world.addBuilding('wall', 0, 18, 6 + i);
world.addBuilding('wall', 0, 19, 6);
// units
world.addUnit('harvester', 0, 15.5, 10.5, { facing: 1.2, cargoFill: 0.6, moving: true, animTime: 1.2 });
world.addUnit('harvester', 0, 25.5, 14.5, { facing: 0.3, cargoFill: 0.3, harvesting: true });
world.addUnit('tank', 0, 20.5, 11.5, { facing: 0.2, turretFacing: 0.0, moving: true });
world.addUnit('tank', 0, 21.5, 13.5, { facing: 0.5, turretFacing: 0.1, fireFlash: 0.05 });
world.addUnit('heavytank', 0, 22.5, 9.5, { facing: 0.0, turretFacing: -0.2 });
world.addUnit('scout', 0, 19.5, 15.5, { facing: 0.9, moving: true });
world.addUnit('artillery', 0, 16.5, 16.5, { facing: 0.4 });
world.addUnit('infantry', 0, 23.5, 12.5, { facing: 0.1, moving: true, animTime: 0.3 });
world.addUnit('infantry', 0, 24.5, 11.5, { facing: 0.2, fireFlash: 0.05, squad: 2 });
world.addUnit('rocketeer', 0, 23.5, 15.5, { facing: 0.3 });
world.addUnit('engineer', 0, 18.5, 17.5, { facing: 0.6, moving: true });
world.addUnit('mcv', 0, 8.5, 17.5, { facing: 0.0 });
world.addUnit('gunship', 0, 20.5, 7.5, { facing: 0.4, z: 1.2 });
world.addUnit('dropship', 0, 6.5, 20.5, { facing: -1.2, z: 1.5 });
world.addUnit('tank', 1, 27.5, 12.5, { facing: Math.PI, turretFacing: Math.PI + 0.2, hp: 150 });
world.addUnit('infantry', 1, 27.5, 10.5, { facing: Math.PI });
world.addUnit('beast', -1, 26.5, 18.5, { facing: 2.6 });
world.addUnit('beast', -1, 21.5, 19.5, { submerged: true, moving: true });
world.addBuilding('turret', 1, 29, 11, { turretFacing: Math.PI });
world.projectiles.push({ id: 1, type: 'shell', x: 25, y: 12.4, z: 0, angle: 0.1, owner: 0, age: 0 });
world.projectiles.push({ id: 2, type: 'rocket', x: 26, y: 11.2, z: 0.3, angle: Math.PI, owner: 1, age: 0 });
world.projectiles.push({ id: 3, type: 'missile', x: 24, y: 17, z: 1.2, angle: 0.4, owner: 0, age: 0 });
world.projectiles.push({ id: 4, type: 'plasma', x: 25.5, y: 9, z: 0.2, angle: 0.4, owner: 1, age: 0 });
// anti-air check: rockets at the gunship's altitude must be drawn at the gunship, not above it
world.projectiles.push({ id: 5, type: 'rocket', x: 21.6, y: 7.9, z: 1.2, angle: Math.PI + 0.35, owner: 1, age: 0 });
world.projectiles.push({ id: 6, type: 'missile', x: 22.4, y: 8.2, z: 1.2, angle: Math.PI + 0.35, owner: 1, age: 0 });

const wr = gfx.createWorldRenderer(world);
const tPre = performance.now() - t0;
const view = { x: (location.hash.includes("far") ? 14 : 4) * 24, y: 4.5 * 24, w: 640 - 144, h: 360 };
// warm-up events
wr.handleEvent({ type: 'exploded', x: 26.5, y: 13.5, size: 3 });
wr.handleEvent({ type: 'weaponImpacted', weapon: 'cannon', warhead: 'ap', x: 27.4, y: 12.3, splash: 0.25 });
wr.handleEvent({ type: 'weaponFired', sourceId: 9, weapon: 'mg', x: 19.5, y: 15.5, targetX: 27.5, targetY: 10.5, owner: 0 });
wr.handleEvent({ type: 'harvestUnloaded', owner: 0, amount: 700, x: 14.5, y: 10 });
for (let i = 0; i < 12; i++) wr.update(1 / 60);
wr.handleEvent({ type: 'weaponFired', sourceId: 9, weapon: 'mg', x: 19.5, y: 15.5, targetX: 27.5, targetY: 10.5, owner: 0 });

const screen = document.createElement('canvas');
screen.width = 640; screen.height = 360;
const g = screen.getContext('2d');
g.imageSmoothingEnabled = false;
const selection = new Set([world.units[2].id, world.units[3].id, world.buildings[3].id]);
const drawFrame = (t) => {
  g.fillStyle = '#000'; g.fillRect(0, 0, 640, 360);
  wr.draw(g, view, { player: 0, selection, hoverId: world.units[14].id, time: t, placement: { item: 'power', tx: 4, ty: 20, valid: false, player: 0 } });
  // sidebar mock
  gfx.ui.panel(g, 496, 0, 144, 360);
  gfx.ui.panel(g, 500, 18, 136, 136, 'inset');
  wr.drawMinimap(g, { x: 502, y: 20, w: 132, h: 132 }, { player: 0, viewPixels: view, radarOn: true });
  gfx.font.draw(g, 'CREDITS 2500', 568, 5, { color: gfx.palette.amber, align: 'center', shadow: true });
  gfx.ui.button(g, 500, 158, 44, 14, 'BAU', 'active');
  gfx.ui.button(g, 546, 158, 44, 14, 'EINH.', 'normal');
  gfx.ui.button(g, 592, 158, 44, 14, 'VERK.', 'hover');
  const items = ['power', 'refinery', 'barracks', 'factory', 'radar', 'turret', 'tank', 'harvester'];
  items.forEach((it, i) => {
    const x = 502 + (i % 2) * 68, y = 176 + Math.floor(i / 2) * 44;
    g.drawImage(gfx.icon(it, 'blue'), x, y);
  });
  gfx.ui.vbar(g, 638 - 6, 176, 5, 170, 0.6, gfx.palette.green, 0.8);
  gfx.ui.cursor(g, 'attack', 300, 200, t);
  gfx.ui.cursor(g, 'default', 420, 60, t);
};
drawFrame(0.3);
let avg = 0;
if (perf) {
  // stress: ~100 units and ~40 buildings
  for (let i = 0; i < 90; i++) world.addUnit(['tank', 'infantry', 'harvester', 'scout', 'heavytank', 'rocketeer'][i % 6], i % 2, 6 + (i % 18), 6 + Math.floor(i / 18) * 2, { facing: i * 0.3, moving: true, animTime: i * 0.1 });
  for (let i = 0; i < 26; i++) world.addBuilding(['power', 'silo', 'turret', 'barracks'][i % 4], 1, 22 + (i % 6) * 3, 6 + Math.floor(i / 6) * 3);
  const N = 300;
  const s = performance.now();
  for (let i = 0; i < N; i++) {
    world.tick = i;
    if (i % 10 === 0) wr.handleEvent({ type: 'exploded', x: 10 + (i % 12), y: 10, size: 2 });
    wr.update(1 / 60);
    wr.draw(g, view, { player: 0, selection, time: i / 60 });
  }
  avg = (performance.now() - s) / N;
  drawFrame(1.0);
}
const c = document.getElementById('c');
c.width = 1280; c.height = 720;
const out = c.getContext('2d');
out.imageSmoothingEnabled = false;
out.drawImage(screen, 0, 0, 1280, 720);
window.__result = { prerenderMs: Math.round(tPre), avgDrawMs: +avg.toFixed(2), units: world.units.length, buildings: world.buildings.length };
window.__done = true;
