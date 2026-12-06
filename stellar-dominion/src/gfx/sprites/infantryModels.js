// Voxel soldiers (rendered with k = 1 for a readable 3/4 view).
// frame 0..3 = walk cycle, 4 = firing pose, 5 = standing idle.

import { VoxelModel } from './voxel.js';
import { M } from './materials.js';

const LEG_X = [[3, 3], [4, 2], [3, 3], [2, 4]];

export function soldierModel(type, frame) {
  const m = new VoxelModel(8, 5, 9, 3, 2.5);
  const walking = frame <= 3;
  const [lx, rx] = walking ? LEG_X[frame] : [3, 3];
  // legs + boots
  m.box(lx, 1, 1, lx, 1, 2, M.OLIVE).set(lx, 1, 0, M.DARK);
  m.box(rx, 3, 1, rx, 3, 2, M.OLIVE).set(rx, 3, 0, M.DARK);
  // torso armour
  m.box(2, 1, 3, 3, 3, 5, M.TEAM);
  m.box(2, 1, 3, 3, 3, 3, M.DARK);
  // arms
  const armSwing = walking ? (frame === 1 ? 1 : frame === 3 ? -1 : 0) : 0;
  m.box(3 - armSwing, 0, 4, 3 - armSwing, 0, 5, M.TEAM_DARK);
  // head + helmet
  m.box(3, 2, 6, 3, 2, 6, M.SKIN);
  m.box(2, 2, 6, 2, 2, 6, M.TEAM_DARK);
  m.box(2, 2, 7, 3, 2, 7, M.TEAM_DARK);
  m.set(2, 1, 6, M.TEAM_DARK).set(2, 3, 6, M.TEAM_DARK);

  const firing = frame === 4;
  if (type === 'rocketeer') {
    m.box(1, 3, 6, 5, 3, 6, M.OLIVE);
    m.set(5, 3, 6, M.DARK);
    m.set(0, 3, 6, M.DARK);
    m.box(3, 4, 4, 3, 4, 5, M.TEAM_DARK);
    if (firing) m.set(0, 3, 7, M.FIRE).set(6, 3, 6, M.LAMP);
  } else if (type === 'engineer') {
    m.box(1, 1, 3, 1, 3, 5, M.HAZARD);
    m.set(1, 2, 6, M.HAZARD);
    m.box(3, 4, 4, 4, 4, 4, M.BARREL);
    m.box(3, 4, 5, 3, 4, 5, M.TEAM_DARK);
  } else {
    const gz = firing ? 5 : 4;
    m.box(3, 4, 4, 3, 4, 5, M.TEAM_DARK);
    m.box(3, 3, gz, 5, 3, gz, M.BARREL);
    if (firing) m.set(6, 3, gz, M.LAMP).set(7, 3, gz, M.FIRE);
  }
  return m;
}

/** Formation offsets (pixels) for 1–3 squad members around the unit centre. */
export const SQUAD_OFFSETS = Object.freeze({
  1: [[0, 1]],
  2: [[-4, -1], [4, 2]],
  3: [[-5, -3], [5, -2], [0, 4]],
});
