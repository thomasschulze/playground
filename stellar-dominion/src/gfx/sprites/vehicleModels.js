// Voxel model builders for every vehicle / aircraft / turret head.
// Model space: +x = forward (front of the vehicle), +y = right side, +z = up.

import { VoxelModel } from './voxel.js';
import { M } from './materials.js';
import { hash2 } from '../core/noise.js';

function tracks(m, len, width, h = 2) {
  m.box(0, 0, 0, len - 1, 2, h, M.TRACK);
  m.box(0, width - 3, 0, len - 1, width - 1, h, M.TRACK);
  // rounded track ends
  m.carve((x, y, z) => (x === 0 || x === len - 1) && z === 0 && (y <= 2 || y >= width - 3));
  m.carve((x, y, z) => (x === 0 || x === len - 1) && z === h && (y <= 2 || y >= width - 3));
}

function tank() {
  const m = new VoxelModel(18, 14, 6, 9, 7);
  tracks(m, 18, 14);
  m.box(1, 0, 3, 16, 2, 3, M.HULL_DARK);
  m.box(1, 11, 3, 16, 13, 3, M.HULL_DARK);
  m.box(1, 3, 0, 16, 10, 4, M.HULL);
  m.carve((x, y, z) => x >= 15 && z === 4 && y >= 3 && y <= 10);
  m.box(2, 3, 4, 4, 10, 4, M.TEAM);
  m.box(1, 5, 4, 2, 8, 4, M.GRILLE);
  m.box(16, 4, 2, 16, 4, 2, M.LAMP).box(16, 9, 2, 16, 9, 2, M.LAMP);
  m.box(15, 3, 3, 16, 10, 3, M.HULL);
  return m;
}

function tankTurret() {
  const m = new VoxelModel(17, 10, 4, 6, 5);
  m.cyl(6, 5, 3.7, 3.5, 0, 1, M.HULL);
  m.cyl(5.5, 5, 3.0, 2.8, 2, 2, M.TEAM);
  m.box(4, 3, 3, 5, 4, 3, M.HULL_DARK);
  m.box(9, 4, 1, 15, 5, 1, M.BARREL);
  m.box(15, 4, 1, 16, 5, 2, M.DARK);
  m.box(1, 5, 1, 2, 6, 2, M.DARK);
  return m;
}

function heavyTank() {
  const m = new VoxelModel(21, 17, 7, 10.5, 8.5);
  m.box(0, 0, 0, 20, 3, 2, M.TRACK);
  m.box(0, 13, 0, 20, 16, 2, M.TRACK);
  m.carve((x, y, z) => (x === 0 || x === 20) && (z === 0 || z === 2) && (y <= 3 || y >= 13));
  m.box(1, 0, 3, 19, 3, 3, M.HULL_DARK);
  m.box(1, 13, 3, 19, 16, 3, M.HULL_DARK);
  m.box(1, 4, 0, 19, 12, 5, M.HULL);
  m.carve((x, y, z) => x >= 17 && z >= 4 && y >= 4 && y <= 12 && z - 3 > 19 - x);
  m.box(2, 4, 5, 5, 12, 5, M.TEAM);
  m.box(1, 6, 5, 2, 10, 5, M.GRILLE);
  m.box(6, 1, 4, 16, 2, 4, M.TEAM_DARK).box(6, 14, 4, 16, 15, 4, M.TEAM_DARK);
  m.box(19, 5, 2, 19, 5, 2, M.LAMP).box(19, 11, 2, 19, 11, 2, M.LAMP);
  return m;
}

function heavyTurret() {
  const m = new VoxelModel(20, 12, 4, 7, 6);
  m.box(2, 1, 0, 11, 10, 1, M.HULL);
  m.carve((x, y) => (x === 2 || x === 11) && (y === 1 || y === 10));
  m.box(3, 2, 2, 10, 9, 2, M.TEAM);
  m.box(4, 4, 3, 6, 7, 3, M.HULL_DARK);
  m.box(12, 3, 1, 18, 4, 1, M.BARREL).box(12, 7, 1, 18, 8, 1, M.BARREL);
  m.box(18, 3, 1, 19, 4, 2, M.DARK).box(18, 7, 1, 19, 8, 2, M.DARK);
  m.box(0, 3, 1, 1, 8, 2, M.DARK);
  return m;
}

function scout() {
  const m = new VoxelModel(14, 11, 6, 7, 5.5);
  for (const [x0, y0] of [[1, 0], [9, 0], [1, 9], [9, 9]]) m.box(x0, y0, 0, x0 + 2, y0 + 1, 2, M.WHEEL);
  m.box(1, 2, 1, 12, 8, 2, M.TEAM);
  m.box(11, 2, 1, 13, 8, 1, M.HULL);
  m.box(13, 3, 2, 13, 3, 2, M.LAMP).box(13, 7, 2, 13, 7, 2, M.LAMP);
  m.box(1, 3, 3, 2, 7, 3, M.GRILLE);
  // roll cage
  m.box(4, 2, 3, 4, 2, 4, M.DARK).box(4, 8, 3, 4, 8, 4, M.DARK);
  m.box(8, 2, 3, 8, 2, 4, M.DARK).box(8, 8, 3, 8, 8, 4, M.DARK);
  m.box(4, 2, 5, 8, 2, 5, M.DARK).box(4, 8, 5, 8, 8, 5, M.DARK);
  m.box(5, 4, 3, 6, 6, 3, M.HULL_DARK);
  m.box(6, 5, 4, 11, 5, 4, M.BARREL);
  return m;
}

function artillery() {
  const m = new VoxelModel(18, 14, 7, 9, 7);
  tracks(m, 18, 14);
  m.box(1, 3, 0, 16, 10, 3, M.HULL);
  m.box(12, 3, 4, 16, 10, 4, M.HULL);
  m.box(16, 4, 3, 16, 9, 4, M.GLASS);
  m.box(1, 3, 4, 10, 10, 4, M.HULL_DARK);
  m.box(2, 3, 5, 10, 10, 6, M.TEAM);
  for (let x = 3; x <= 9; x += 2) for (const y of [4, 6, 7, 9]) m.set(x, y, 6, M.DARK);
  m.box(11, 3, 5, 11, 10, 5, M.HULL_DARK);
  return m;
}

function harvester(cargoLevel = 0) {
  const m = new VoxelModel(21, 15, 8, 10.5, 7.5);
  tracks(m, 20, 15);
  m.box(1, 3, 0, 18, 11, 3, M.HULL);
  m.box(2, 2, 4, 12, 12, 6, M.TEAM);
  m.box(2, 2, 4, 12, 12, 4, M.TEAM_DARK);
  m.carve((x, y, z) => x >= 3 && x <= 11 && y >= 3 && y <= 11 && z >= 5);
  if (cargoLevel > 0) {
    for (let x = 3; x <= 11; x++) for (let y = 3; y <= 11; y++) {
      const top = 4 + Math.min(2, Math.floor(cargoLevel * 0.7 + hash2(x, y, 9) * 1.4));
      for (let z = 5; z <= top; z++) m.set(x, y, z, M.CARGO);
    }
  } else {
    m.box(3, 3, 4, 11, 11, 4, M.DARK);
  }
  m.box(14, 3, 4, 18, 9, 6, M.HULL);
  m.box(18, 4, 5, 18, 8, 5, M.GLASS);
  m.box(14, 3, 5, 17, 3, 5, M.GLASS);
  m.box(15, 4, 7, 17, 8, 7, M.HULL_DARK);
  m.box(13, 11, 4, 13, 11, 7, M.DARK);
  m.box(20, 1, 0, 20, 13, 2, M.HAZARD);
  m.box(19, 2, 0, 19, 12, 1, M.DARK);
  m.box(18, 10, 4, 18, 10, 4, M.LAMP);
  return m;
}

function mcv() {
  const m = new VoxelModel(23, 15, 9, 11.5, 7.5);
  tracks(m, 22, 15);
  m.box(1, 3, 0, 20, 11, 4, M.HULL);
  m.box(1, 3, 4, 14, 11, 4, M.TEAM);
  m.box(16, 3, 5, 20, 11, 6, M.HULL);
  m.box(20, 4, 5, 20, 10, 5, M.GLASS);
  m.box(17, 4, 7, 19, 10, 7, M.HULL_DARK);
  m.cyl(4.5, 7.5, 2.4, 2.4, 5, 6, M.HULL_DARK);
  m.box(3, 6, 7, 15, 8, 7, M.HAZARD);
  m.box(14, 6, 5, 15, 8, 6, M.HAZARD);
  m.box(9, 2, 5, 11, 3, 6, M.BARREL);
  m.box(21, 4, 2, 21, 4, 2, M.LAMP).box(21, 10, 2, 21, 10, 2, M.LAMP);
  m.box(1, 5, 5, 2, 9, 5, M.GRILLE);
  return m;
}

function gunship() {
  const m = new VoxelModel(18, 17, 5, 9, 8.5);
  m.box(3, 7, 1, 14, 9, 3, M.HULL);
  m.box(0, 8, 2, 3, 8, 2, M.HULL);
  m.box(0, 6, 3, 1, 10, 3, M.TEAM);
  m.box(13, 7, 3, 15, 9, 3, M.GLASS);
  m.box(15, 7, 1, 17, 9, 2, M.HULL);
  m.box(17, 8, 1, 17, 8, 1, M.DARK);
  m.box(9, 1, 2, 11, 15, 2, M.TEAM);
  m.box(4, 3, 2, 6, 13, 2, M.TEAM_DARK);
  m.box(8, 0, 1, 12, 1, 3, M.HULL_DARK).box(8, 15, 1, 12, 16, 3, M.HULL_DARK);
  m.box(7, 0, 2, 7, 1, 2, M.GLOW).box(7, 15, 2, 7, 16, 2, M.GLOW);
  m.box(10, 4, 1, 13, 4, 1, M.DARK).box(10, 12, 1, 13, 12, 1, M.DARK);
  m.box(2, 8, 1, 2, 8, 1, M.GLOW);
  return m;
}

function dropship() {
  const m = new VoxelModel(38, 30, 8, 19, 15);
  for (let x = 0; x < 38; x++) {
    const hw = x < 24 ? 14 : Math.max(2, 14 - (x - 24) * 1.0);
    for (let y = 0; y < 30; y++) {
      const dy = Math.abs(y + 0.5 - 15);
      if (dy > hw) continue;
      const hTop = dy < 5 ? 5 : dy < 9 ? 3 : 2;
      m.box(x, y, 0, x, y, hTop - (x > 34 ? 1 : 0), M.HULL);
    }
  }
  m.box(3, 11, 6, 30, 18, 6, M.HULL_DARK);
  m.box(4, 12, 7, 26, 17, 7, M.HULL);
  m.box(27, 12, 6, 32, 17, 6, M.GLASS);
  m.box(6, 2, 3, 20, 4, 3, M.TEAM).box(6, 25, 3, 20, 27, 3, M.TEAM);
  m.box(8, 5, 3, 22, 6, 3, M.TEAM_DARK).box(8, 23, 3, 22, 24, 3, M.TEAM_DARK);
  for (const y of [3, 9, 20, 26]) m.box(0, y - 1, 1, 2, y + 1, 3, M.DARK);
  for (const y of [3, 9, 20, 26]) m.box(0, y - 1, 2, 0, y + 1, 2, M.GLOW);
  m.box(10, 13, 7, 22, 16, 7, M.GRILLE);
  m.box(36, 15, 1, 37, 15, 1, M.LAMP);
  m.box(14, 0, 2, 14, 0, 2, M.LAMP).box(14, 29, 2, 14, 29, 2, M.LAMP);
  return m;
}

function wreck(seed = 1) {
  const m = tank();
  m.carve((x, y, z) => z >= 3 && hash2(x, y + z * 31, seed) < 0.35);
  return m;
}

// ---------------- building heads (rendered with k = 1) ----------------

function turretHead() {
  const m = new VoxelModel(16, 11, 5, 6, 5.5);
  m.cyl(6, 5.5, 4.2, 4.2, 0, 2, M.HULL);
  m.cyl(6, 5.5, 3.2, 3.2, 3, 3, M.TEAM);
  m.box(5, 4, 4, 6, 5, 4, M.HULL_DARK);
  m.box(10, 5, 1, 15, 5, 2, M.BARREL);
  m.box(1, 4, 1, 2, 7, 2, M.DARK);
  return m;
}

function rocketHead() {
  const m = new VoxelModel(14, 12, 6, 6, 6);
  m.box(2, 2, 0, 9, 9, 3, M.HULL);
  m.box(2, 1, 1, 9, 1, 3, M.TEAM).box(2, 10, 1, 9, 10, 3, M.TEAM);
  m.box(3, 3, 4, 8, 8, 4, M.TEAM);
  m.box(10, 3, 1, 10, 8, 3, M.HULL_DARK);
  for (const y of [3, 5, 6, 8]) m.box(10, y, 1, 11, y, 1, M.DARK).box(10, y, 3, 11, y, 3, M.DARK);
  m.box(0, 4, 1, 1, 7, 2, M.DARK);
  return m;
}

function radarDish() {
  const m = new VoxelModel(12, 14, 9, 5, 7);
  for (let y = 0; y < 14; y++) for (let z = 1; z < 9; z++) {
    const dy = y + 0.5 - 7, dz = z + 0.5 - 5;
    const r2 = dy * dy + dz * dz * 1.3;
    if (r2 > 36) continue;
    const x = 4 + Math.round(r2 / 14);
    m.set(x, y, z, r2 > 30 ? M.HULL : M.DISH);
    m.set(x + 1, y, z, M.HULL);
  }
  m.box(4, 7, 5, 9, 7, 5, M.DARK);
  m.set(9, 7, 5, M.LAMP);
  m.box(3, 6, 0, 4, 7, 3, M.HULL);
  return m;
}

function citadelEmitter() {
  const m = new VoxelModel(16, 12, 6, 6, 6);
  m.cyl(6, 6, 4.5, 4.5, 0, 1, M.HULL);
  m.cyl(6, 6, 3.4, 3.4, 2, 3, M.TEAM);
  m.box(9, 5, 2, 14, 6, 3, M.HULL_DARK);
  m.box(14, 4, 2, 15, 7, 3, M.FIRE);
  m.cyl(6, 6, 1.8, 1.8, 4, 5, M.FIRE);
  return m;
}

/** Registry: model builders by type key. */
export const VEHICLE_MODELS = Object.freeze({
  tank: { hull: tank, turret: tankTurret, hullHeight: 5 },
  heavytank: { hull: heavyTank, turret: heavyTurret, hullHeight: 6 },
  scout: { hull: scout },
  artillery: { hull: artillery },
  harvester: { hull: harvester },
  mcv: { hull: mcv },
  gunship: { hull: gunship },
  dropship: { hull: dropship },
  wreck: { hull: wreck },
});

export const HEAD_MODELS = Object.freeze({
  turret: turretHead,
  rturret: rocketHead,
  radar: radarDish,
  citadel: citadelEmitter,
});
