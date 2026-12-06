// Structure painters: each composes a building from shaded primitives on a Raster25D.
// All buildings share one material table so they read as one coherent tech style.

import { Raster25D } from './raster25d.js';
import { RAMPS, TEAM_RAMPS, CRYSTAL_RAMPS } from '../palette.js';

export const B = Object.freeze({
  CONC: 1, METAL: 2, TEAM: 3, DARK: 4, WINDOW: 5, LAMP: 6, HAZARD: 7, STEEL: 8, TEAM_DARK: 9,
  ENERGY: 10, CRYSTAL: 11, PAD: 12, RUST: 13, PLASMA: 14, BLACK: 15, DOME: 16, CONC_DARK: 17,
});

const OFF = ['#14171c', '#1c2027'];

export function buildingMaterials(team = 'blue', crystal = 'cyan') {
  const t = TEAM_RAMPS[team] || TEAM_RAMPS.blue;
  const m = [];
  m[B.CONC] = { ramp: RAMPS.concrete, bias: 0 };
  m[B.CONC_DARK] = { ramp: RAMPS.concrete, bias: -2 };
  m[B.METAL] = { ramp: RAMPS.metal, bias: 0 };
  m[B.STEEL] = { ramp: RAMPS.steel, bias: 0 };
  m[B.TEAM] = { ramp: t, bias: 0 };
  m[B.TEAM_DARK] = { ramp: t, bias: -1 };
  m[B.DARK] = { ramp: RAMPS.dark, bias: 0 };
  m[B.BLACK] = { ramp: RAMPS.dark, bias: -3 };
  m[B.WINDOW] = { ramp: RAMPS.glass, emissive: true, bias: 4, offRamp: OFF };
  m[B.LAMP] = { ramp: RAMPS.lamp, emissive: true, bias: 3, offRamp: OFF };
  m[B.ENERGY] = { ramp: RAMPS.energy, emissive: true, bias: 4, offRamp: OFF };
  m[B.CRYSTAL] = { ramp: CRYSTAL_RAMPS[crystal] || CRYSTAL_RAMPS.cyan, emissive: true, bias: 4, offRamp: OFF };
  m[B.PLASMA] = { ramp: RAMPS.plasma, emissive: true, bias: 4, offRamp: OFF };
  m[B.HAZARD] = { ramp: RAMPS.hazard, bias: 0 };
  m[B.PAD] = { ramp: RAMPS.concrete, bias: -1 };
  m[B.RUST] = { ramp: RAMPS.rust, bias: 0 };
  m[B.DOME] = { ramp: RAMPS.glass, bias: 1, smooth: true };
  return m;
}

// ---------- paint helpers ----------
const hazardStripe = (u, v) => (((u + v) % 6) < 3 ? B.HAZARD : B.BLACK);
const teamTrim = (u, v, d) => (v >= d - 3 ? (v === d - 3 ? B.TEAM_DARK : B.TEAM) : 0);
const rivetEdge = (u, v, w, d) => ((u === 1 || u === w - 2) && (v === 1 || v === d - 2) ? B.DARK : 0);

function windowRow(u, v, v0, v1, every = 4, w = 2) {
  if (v >= v0 && v <= v1 && u % every < w && u > 1) return B.WINDOW;
  return 0;
}

function slab(r, w, d, h = 2, edge = true) {
  r.box(0, 0, 0, w, d, h, B.CONC, (face, u, v) => {
    if (face !== 'top') return v === 0 ? B.CONC_DARK : 0;
    if (edge && (u < 2 || v < 2 || u >= w - 2 || v >= d - 2)) return hazardStripe(u, v);
    if ((u % 12 === 0 || v % 12 === 0)) return B.CONC_DARK;
    return 0;
  });
}

// ---------- painters ----------

function cyard(r) {
  slab(r, 72, 72, 3);
  r.box(4, 8, 3, 42, 46, 18, B.METAL, (face, u, v) => {
    if (face === 'front') {
      if (u >= 14 && u <= 29 && v <= 11) return u === 14 || u === 29 || v === 11 ? B.HAZARD : (v % 3 === 0 ? B.BLACK : B.DARK);
      if (v === 15 || v === 16) return B.TEAM;
      return windowRow(u, v, 7, 9, 5, 3) || (u % 8 === 0 ? B.STEEL : 0);
    }
    if (teamTrim(u, v, 46)) return teamTrim(u, v, 46);
    if (u > 25 && u < 39 && v > 18 && v < 32) return (u === 26 || u === 38 || v === 19 || v === 31) ? B.TEAM_DARK : B.TEAM;
    if (v > 33 && v < 40 && u > 4 && u < 22) return u % 3 === 0 ? B.BLACK : B.DARK;
    return rivetEdge(u, v, 42, 46) || (v % 9 === 0 ? B.STEEL : 0);
  });
  r.box(8, 12, 21, 18, 14, 6, B.STEEL, (face, u, v) => (face === 'front' && v >= 2 && v <= 3 && u > 0 && u < 17 ? B.WINDOW : 0));
  r.cyl(58, 58, 8, 3, 9, B.CONC, (face, u, v) => (face === 'side' && v >= 5 && v <= 6 ? B.TEAM : 0));
  r.dome(58, 58, 12, 8, B.METAL, 0.55);
  r.box(51, 6, 3, 8, 8, 36, B.STEEL, (face, u, v) => (face === 'front' && ((u + v) % 4 === 0 || (u - v + 40) % 4 === 0) ? B.DARK : 0));
  r.box(14, 8, 39, 54, 4, 3, B.HAZARD, (face, u) => (u % 6 < 3 ? B.HAZARD : B.BLACK));
  r.box(60, 6, 35, 9, 8, 6, B.METAL, (face, u, v) => (face === 'front' && v >= 2 && v <= 3 && u > 1 && u < 7 ? B.WINDOW : 0));
  r.pole(22, 10, 26, 13, B.DARK);
  r.box(20, 9, 24, 5, 3, 3, B.HAZARD);
  r.light(55, 6, 42, '#ff4030', 0, 1.2);
  r.light(15, 8, 42, '#ff4030', 0.5, 1.2);
  r.light(10, 12, 27, '#ffe070', 0.2, 0.6);
}

function power(r) {
  slab(r, 48, 48, 2);
  r.box(26, 30, 2, 20, 14, 10, B.METAL, (face, u, v) => {
    if (face === 'front') return windowRow(u, v, 5, 6, 4, 2) || (v === 8 ? B.TEAM : 0);
    return teamTrim(u, v, 14) || rivetEdge(u, v, 20, 14);
  });
  r.cyl(14, 16, 11, 2, 12, B.CONC, (face, u, v) => (face === 'side' && (v === 8 || v === 9) ? B.TEAM : face === 'side' && v === 2 ? B.CONC_DARK : 0));
  r.dome(14, 16, 14, 11, B.METAL, 0.45, (f, u, v) => (u * u + v * v < 0.08 ? B.ENERGY : 0));
  r.cyl(36, 15, 9, 2, 20, B.CONC, (face, u, v) => {
    if (face === 'top') return u * u + v * v < 36 ? (u * u + v * v < 9 ? B.ENERGY : B.BLACK) : 0;
    return v === 16 || v === 17 ? B.TEAM_DARK : 0;
  });
  r.box(22, 14, 5, 8, 3, 3, B.STEEL);
  r.box(16, 30, 4, 3, 10, 3, B.STEEL);
  r.box(4, 34, 2, 16, 10, 4, B.METAL, (face, u, v) => (face === 'top' && u % 4 === 1 ? B.DARK : 0));
  r.light(36, 6, 22, '#ff4030', 0, 1);
  r.light(14, 4, 14, '#7ff0ff', 0.4, 2);
  r.anchor('smoke', 36, 15, 23);
  r.anchor('glow', 14, 16, 26);
}

function refinery(r) {
  slab(r, 72, 48, 2);
  r.box(2, 2, 2, 38, 30, 14, B.METAL, (face, u, v) => {
    if (face === 'front') return windowRow(u, v, 7, 9, 6, 3) || (v === 12 ? B.TEAM : 0);
    return teamTrim(u, v, 30) || rivetEdge(u, v, 38, 30) || (u > 26 && v > 4 && v < 24 && u % 3 === 0 ? B.DARK : 0);
  });
  r.cyl(14, 14, 8, 16, 3, B.STEEL, (face, u, v) => (face === 'top' && u * u + v * v < 40 ? B.CRYSTAL : 0));
  r.cyl(54, 12, 8, 2, 20, B.METAL, (face, u, v) => (face === 'side' && (v === 12 || v === 13) ? B.TEAM : face === 'side' && Math.abs(u + 0.4) < 0.15 && v > 2 && v < 10 ? B.CRYSTAL : 0));
  r.dome(54, 12, 22, 8, B.METAL, 0.45);
  r.cyl(62, 30, 7, 2, 16, B.METAL, (face, u, v) => (face === 'side' && (v === 9 || v === 10) ? B.TEAM : 0));
  r.dome(62, 30, 18, 7, B.METAL, 0.45);
  r.box(40, 10, 9, 8, 3, 3, B.STEEL);
  r.box(40, 26, 6, 16, 3, 3, B.STEEL);
  r.box(26, 34, 2, 20, 13, 7, B.METAL, (face, u, v) => {
    if (face === 'front') return u >= 5 && u <= 14 && v <= 4 ? (v % 2 ? B.BLACK : B.DARK) : (v === 6 ? B.HAZARD : 0);
    return u >= 4 && u <= 15 && v >= 3 && v <= 9 ? B.CRYSTAL : 0;
  });
  r.light(54, 4, 24, '#ff4030', 0, 1);
  r.light(27, 40, 9, '#ffd040', 0.3, 2);
  r.light(45, 40, 9, '#ffd040', 0.8, 2);
}

function barracks(r) {
  slab(r, 48, 48, 2);
  r.box(38, 6, 2, 8, 22, 6, B.CONC, (face, u, v) => (face === 'top' && v % 5 === 0 ? B.CONC_DARK : 0));
  r.vault(2, 5, 2, 34, 22, B.TEAM_DARK, (f, u, v) => (u % 5 === 0 ? B.DARK : Math.abs(v) < 0.18 ? B.TEAM : 0));
  r.box(2, 26, 2, 34, 4, 10, B.METAL, (face, u, v) => {
    if (face !== 'front') return 0;
    if (u >= 13 && u <= 21 && v <= 7) return u === 13 || u === 21 || v === 7 ? B.STEEL : B.BLACK;
    if (v >= 4 && v <= 5 && (u === 5 || u === 6 || u === 28 || u === 29)) return B.WINDOW;
    return 0;
  });
  r.pole(42, 38, 2, 24, B.STEEL);
  r.box(43, 37, 18, 8, 1, 6, B.TEAM, (face, u, v) => (face === 'front' && (v === 2 || v === 3) && u > 1 && u < 6 ? B.TEAM_DARK : 0));
  r.box(4, 34, 2, 8, 6, 3, B.RUST);
  r.box(14, 36, 2, 6, 6, 3, B.RUST);
  r.light(17, 28, 11, '#ffe070', 0, 0.5);
}

function factory(r) {
  slab(r, 72, 48, 2);
  r.box(2, 2, 2, 68, 36, 16, B.METAL, (face, u, v) => {
    if (face !== 'front') return 0;
    if (u >= 22 && u <= 46 && v <= 13) {
      if (u <= 23 || u >= 45 || v >= 12) return hazardStripe(u, v);
      return v % 3 === 0 ? B.BLACK : B.DARK;
    }
    if (v >= 14) return v === 14 ? B.TEAM_DARK : B.TEAM;
    return windowRow(u, v, 8, 10, 6, 3) || (u % 11 === 0 ? B.STEEL : 0);
  });
  for (let i = 0; i < 3; i++) {
    r.ridge(4, 4 + i * 11, 18, 64, 10, 5, B.STEEL, (f, u, v) => (v < 4 && u % 8 > 1 ? B.DOME : u % 8 === 0 ? B.DARK : v >= 8 ? B.TEAM_DARK : 0));
  }
  r.cyl(64, 9, 3, 18, 12, B.STEEL, (face, u, v) => (face === 'side' && v % 4 === 0 ? B.DARK : face === 'top' && u * u + v * v < 3 ? B.BLACK : 0));
  r.light(25, 38, 16, '#ffb020', 0, 2.5);
  r.light(45, 38, 16, '#ffb020', 0.5, 2.5);
  r.light(64, 6, 31, '#ff4030', 0.2, 1);
  r.anchor('smoke', 64, 9, 31);
}

function radar(r) {
  slab(r, 48, 48, 2);
  r.box(4, 22, 2, 26, 22, 12, B.METAL, (face, u, v) => {
    if (face === 'front') return windowRow(u, v, 6, 7, 4, 2) || (v === 10 ? B.TEAM : 0);
    return teamTrim(u, v, 22) || rivetEdge(u, v, 26, 22);
  });
  r.dome(14, 12, 2, 9, B.CONC, 0.9);
  r.box(30, 12, 2, 9, 9, 16, B.STEEL, (face, u, v) => (face === 'front' && ((u + v) % 4 === 0 || (u - v + 40) % 4 === 0) ? B.DARK : 0));
  r.light(14, 4, 11, '#ff4030', 0, 1.5);
  r.anchor('dish', 34, 16, 18);
}

function silo(r) {
  r.box(1, 1, 0, 22, 22, 2, B.CONC);
  r.cyl(12, 12, 8, 2, 13, B.METAL, (face, u, v) => {
    if (face !== 'side') return 0;
    if (v === 9 || v === 10) return B.TEAM;
    if (Math.abs(u + 0.25) < 0.14 && v >= 2 && v <= 7) return B.CRYSTAL;
    return 0;
  });
  r.dome(12, 12, 15, 8, B.METAL, 0.42);
  r.light(12, 5, 19, '#ff4030', 0.3, 0.8);
}

function turretBase(r) {
  r.box(1, 1, 0, 22, 22, 2, B.CONC_DARK);
  r.cyl(12, 12, 10, 1, 5, B.CONC, (face, u, v) => (face === 'side' && v === 2 && Math.abs(u) < 0.6 && Math.round(u * 10) % 3 === 0 ? B.BLACK : face === 'top' && u * u + v * v > 64 ? B.CONC_DARK : 0));
  r.anchor('head', 12, 12, 6);
}

function wall(r, mask) {
  const top = (face, u, v) => (face === 'front' && v === 6 ? B.TEAM_DARK : face === 'top' && (u + v) % 7 === 0 ? B.CONC_DARK : 0);
  r.box(6, 6, 0, 12, 12, 10, B.CONC, top);
  if (mask & 1) r.box(7, 0, 0, 10, 7, 9, B.CONC, top);
  if (mask & 2) r.box(17, 7, 0, 7, 10, 9, B.CONC, top);
  if (mask & 4) r.box(7, 17, 0, 10, 7, 9, B.CONC, top);
  if (mask & 8) r.box(0, 7, 0, 7, 10, 9, B.CONC, top);
}

function techcenter(r) {
  slab(r, 48, 48, 2);
  r.box(3, 6, 2, 42, 38, 9, B.METAL, (face, u, v) => {
    if (face === 'front') return windowRow(u, v, 3, 5, 4, 2) || (v === 7 ? B.TEAM : 0);
    return teamTrim(u, v, 38) || rivetEdge(u, v, 42, 38) || (u < 6 && v > 28 ? B.DARK : 0);
  });
  r.cyl(23, 24, 13, 11, 2, B.STEEL, (face, u, v) => (face === 'top' && (Math.atan2(v, u) * 4 / Math.PI) % 1 < 0.15 ? B.TEAM : 0));
  r.dome(23, 24, 13, 11, B.DOME, 0.85, (f, u, v) => ((u - v) > 0.55 && (u - v) < 0.7 ? B.WINDOW : 0));
  r.pole(41, 10, 11, 20, B.STEEL);
  r.box(39, 9, 24, 5, 1, 4, B.TEAM);
  r.light(41, 10, 31, '#ff4030', 0, 1);
  r.light(23, 20, 26, '#a0f8ff', 0.6, 0.4);
}

function hangar(r) {
  r.box(0, 0, 0, 48, 48, 2, B.PAD, (face, u, v) => {
    if (face !== 'top') return 0;
    if (u < 2 || v < 2 || u >= 46 || v >= 46) return hazardStripe(u, v);
    const cu = u - 20, cv = v - 24;
    const ring = cu * cu + cv * cv;
    if (ring > 196 && ring < 240) return B.HAZARD;
    if ((Math.abs(cu + 5) <= 1 || Math.abs(cu - 5) <= 1) && Math.abs(cv) <= 7) return B.CONC;
    if (Math.abs(cv) <= 1 && Math.abs(cu) <= 5) return B.CONC;
    return 0;
  });
  r.box(38, 2, 2, 9, 10, 14, B.METAL, (face, u, v) => (face === 'front' && v === 11 ? B.TEAM : 0));
  r.box(37, 1, 16, 11, 12, 4, B.STEEL, (face, u, v) => (face === 'front' && v >= 1 && v <= 2 ? B.WINDOW : 0));
  r.cyl(42, 40, 4, 2, 6, B.STEEL, (face, u, v) => (face === 'side' && v === 3 ? B.HAZARD : 0));
  r.cyl(42, 31, 3.5, 2, 5, B.STEEL);
  for (let i = 0; i < 6; i++) r.light(4 + i * 6, 3, 2, '#40ff60', i / 6, 1.4);
  r.light(42, 1, 21, '#ff4030', 0, 1);
  r.anchor('pad', 20, 24, 2);
}

function repairpad(r) {
  r.box(0, 0, 0, 48, 48, 3, B.PAD, (face, u, v) => {
    if (face !== 'top') return v === 1 ? B.HAZARD : 0;
    if (u < 2 || v < 2 || u >= 46 || v >= 46) return hazardStripe(u, v);
    if ((Math.abs(u - 24) <= 3 && Math.abs(v - 24) <= 12) || (Math.abs(v - 24) <= 3 && Math.abs(u - 24) <= 12)) return B.TEAM;
    if (u % 8 === 0 || v % 8 === 0) return B.CONC_DARK;
    return 0;
  });
  for (const [x, y] of [[2, 2], [41, 2], [2, 41], [41, 41]]) {
    r.box(x, y, 3, 5, 5, 8, B.METAL, (face, u, v) => (face === 'front' && v === 5 ? B.HAZARD : 0));
  }
  r.box(39, 18, 3, 6, 8, 6, B.STEEL);
  r.box(28, 20, 9, 13, 3, 2, B.HAZARD);
  r.light(4, 3, 11, '#ffb020', 0, 1.5);
  r.light(43, 3, 11, '#ffb020', 0.25, 1.5);
  r.light(4, 42, 11, '#ffb020', 0.5, 1.5);
  r.light(43, 42, 11, '#ffb020', 0.75, 1.5);
}

function citadel(r) {
  r.box(0, 0, 0, 72, 72, 4, B.METAL, (face, u, v) => (face === 'top' && (u % 8 === 0 || v % 8 === 0) ? B.DARK : 0));
  r.box(4, 6, 4, 64, 62, 10, B.METAL, (face, u, v) => {
    if (face === 'front') {
      if (u >= 25 && u <= 38 && v <= 8) return u === 25 || u === 38 || v === 8 ? B.TEAM : B.BLACK;
      if (u % 12 >= 5 && u % 12 <= 7) return v > 1 ? B.TEAM : B.TEAM_DARK;
      return v === 9 ? B.DARK : 0;
    }
    if (u < 3 || v < 3 || u > 60 || v > 58) return B.TEAM_DARK;
    return u % 16 === 0 || v % 16 === 0 ? B.DARK : 0;
  });
  r.box(14, 16, 14, 44, 40, 12, B.STEEL, (face, u, v) => {
    if (face === 'front') return u % 6 === 2 && v > 2 && v < 9 ? B.PLASMA : v >= 10 ? B.TEAM : 0;
    return teamTrim(u, v, 40) || rivetEdge(u, v, 44, 40);
  });
  r.box(24, 24, 26, 24, 26, 9, B.METAL, (face, u, v) => {
    if (face === 'front') return v >= 3 && v <= 4 && u % 4 < 2 ? B.PLASMA : 0;
    return u < 2 || v < 2 || u > 21 || v > 23 ? B.TEAM : 0;
  });
  for (const [x, y] of [[8, 10], [64, 10], [8, 64], [64, 64]]) {
    r.cyl(x, y, 6, 4, 18, B.METAL, (face, u, v) => (face === 'side' && v >= 14 ? B.TEAM : face === 'side' && v % 6 === 3 ? B.DARK : face === 'top' && u * u + v * v < 6 ? B.PLASMA : 0));
    r.light(x, y - 2, 23, '#ff3060', (x + y) / 140, 1.3);
  }
  r.anchor('head', 36, 36, 35);
}

/** Registry of building painters → (raster params, paint fn). */
export const BUILDING_PAINTERS = Object.freeze({
  cyard: { maxZ: 44, paint: cyard },
  power: { maxZ: 30, paint: power },
  refinery: { maxZ: 32, paint: refinery },
  barracks: { maxZ: 30, paint: barracks },
  factory: { maxZ: 32, paint: factory },
  radar: { maxZ: 30, paint: radar },
  silo: { maxZ: 26, paint: silo },
  turret: { maxZ: 8, paint: turretBase },
  rturret: { maxZ: 8, paint: turretBase },
  techcenter: { maxZ: 34, paint: techcenter },
  hangar: { maxZ: 24, paint: hangar },
  repairpad: { maxZ: 14, paint: repairpad },
  citadel: { maxZ: 46, paint: citadel },
});

/** Paint a building into a new raster. */
export function paintBuilding(type, wTiles, hTiles, tile) {
  const p = BUILDING_PAINTERS[type];
  if (!p) return null;
  const r = new Raster25D(wTiles * tile, hTiles * tile, p.maxZ, 4);
  p.paint(r);
  return r;
}

export function paintWall(mask, tile) {
  const r = new Raster25D(tile, tile, 12, 3);
  wall(r, mask);
  return r;
}
