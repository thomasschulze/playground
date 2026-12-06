/**
 * Public entry point of the simulation layer.
 *
 *   import { createWorld } from './sim/index.js';
 *   const world = createWorld(MISSIONS[0], { difficulty: 'normal' });
 *   world.step(); world.issue(0, { type: COMMAND.MOVE, ids: [..], x, y }); world.drainEvents();
 *
 * Event and command names live in src/data/protocol.js (EVENT, COMMAND, BLOCKED_BY).
 */
import { createMissionWorld } from './setup/MissionSetup.js';
import { SimulationApi } from './SimulationApi.js';

export { ALTITUDE_DRAW_FACTOR } from './World.js';
export { categoryOf } from './systems/ProductionSystem.js';

/**
 * Creates a world for a mission definition.
 * @param {object} missionDef entry of MISSIONS (src/data/missions.js)
 * @param {{difficulty?:'easy'|'normal'|'hard', aiForHuman?:boolean}} [options]
 *        aiForHuman: let an AI control player 0 too (headless soak tests / attract mode)
 * @returns {SimulationApi}
 */
export function createWorld(missionDef, options = {}) {
  return new SimulationApi(createMissionWorld(missionDef, options));
}

/** @typedef {SimulationApi} Simulation */
