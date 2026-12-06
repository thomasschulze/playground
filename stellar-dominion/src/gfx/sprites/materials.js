// Material tables for voxel models. Index 0 is always "empty".

import { RAMPS, TEAM_RAMPS, CRYSTAL_RAMPS } from '../palette.js';

export const M = Object.freeze({
  HULL: 1, TEAM: 2, TRACK: 3, DARK: 4, GLASS: 5, LAMP: 6, BARREL: 7, CARGO: 8,
  HAZARD: 9, GLOW: 10, WHEEL: 11, SKIN: 12, OLIVE: 13, TEAM_DARK: 14, FIRE: 15,
  HULL_DARK: 16, GRILLE: 17, BONE: 18, RUST: 19, SOOT: 20, DISH: 21,
});

const stripe = (axis) => (x, y, z, frame) => (((axis === 'x' ? x : y) + frame) % 3 === 0 ? 1 : 0);

/** Build the material list for a team colour (+ crystal colour for cargo). */
export function vehicleMaterials(team = 'blue', crystal = 'cyan', opts = {}) {
  const teamRamp = TEAM_RAMPS[team] || TEAM_RAMPS.blue;
  const mats = [];
  mats[M.HULL] = { ramp: RAMPS.metal, base: 4 };
  mats[M.HULL_DARK] = { ramp: RAMPS.metal, base: 2 };
  mats[M.TEAM] = { ramp: teamRamp, base: 3 };
  mats[M.TEAM_DARK] = { ramp: teamRamp, base: 1 };
  mats[M.TRACK] = { ramp: RAMPS.rubber, base: 2, pattern: stripe('x') };
  mats[M.WHEEL] = { ramp: RAMPS.rubber, base: 2, pattern: stripe('x') };
  mats[M.DARK] = { ramp: RAMPS.dark, base: 3 };
  mats[M.GRILLE] = { ramp: RAMPS.dark, base: 3, pattern: (x) => (x % 2 ? -1 : 1) };
  mats[M.GLASS] = { ramp: RAMPS.glass, base: 3 };
  mats[M.LAMP] = { ramp: RAMPS.lamp, base: 4, emissive: true };
  mats[M.BARREL] = { ramp: RAMPS.steel, base: 3 };
  mats[M.CARGO] = { ramp: CRYSTAL_RAMPS[crystal] || CRYSTAL_RAMPS.cyan, base: 3, pattern: (x, y, z) => ((x * 3 + y * 5 + z) % 4 === 0 ? 2 : 0) };
  mats[M.HAZARD] = { ramp: RAMPS.hazard, base: 3, pattern: (x, y) => ((x + y) % 4 < 2 ? 0 : -3) };
  mats[M.GLOW] = { ramp: RAMPS.energy, base: opts.glowLevel ?? 4, emissive: true };
  mats[M.FIRE] = { ramp: RAMPS.fire, base: opts.fireLevel ?? 5, emissive: true };
  mats[M.SKIN] = { ramp: RAMPS.skin, base: 3 };
  mats[M.OLIVE] = { ramp: RAMPS.olive, base: 3 };
  mats[M.BONE] = { ramp: RAMPS.bone, base: 3 };
  mats[M.RUST] = { ramp: RAMPS.rust, base: 3 };
  mats[M.SOOT] = { ramp: RAMPS.dark, base: 4 };
  mats[M.DISH] = { ramp: RAMPS.concrete, base: 5 };
  return mats;
}

/** Burnt-out wreck materials: everything collapses onto soot/rust tones. */
export function wreckMaterials() {
  const mats = vehicleMaterials('blue');
  for (const key of [M.HULL, M.TEAM, M.TEAM_DARK, M.BARREL, M.HULL_DARK]) mats[key] = { ramp: RAMPS.rust, base: 2 };
  mats[M.GLASS] = { ramp: RAMPS.dark, base: 2 };
  mats[M.LAMP] = { ramp: RAMPS.dark, base: 2 };
  mats[M.GLOW] = { ramp: RAMPS.dark, base: 2 };
  mats[M.HAZARD] = { ramp: RAMPS.rust, base: 1 };
  mats[M.CARGO] = { ramp: RAMPS.dark, base: 3 };
  return mats;
}
