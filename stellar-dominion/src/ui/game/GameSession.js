// One running mission: the simulation world, its renderer and sound director, the
// fixed-step clock and the fan-out of simulation events to all presentation consumers.

import { createWorld } from '../../sim/index.js';
import { TICK_DT } from '../../data/constants.js';
import { MISSION_STATUS } from '../../data/protocol.js';

const MAX_STEPS_PER_FRAME = 10;

export class GameSession {
  /**
   * @param {{mission:object, difficulty:string,
   *          gfx:import('../scenes/Scene.js').Services['gfx'], audio:import('../scenes/Scene.js').Services['audio'],
   *          player?:number, getViewTiles:() => import('../../data/readModel.js').TileRect}} opts
   *        getViewTiles = camera view in TILE units (audio culling/panning)
   */
  constructor({ mission, difficulty, gfx, audio, player = 0, getViewTiles }) {
    this.mission = mission;
    this.player = player;
    /** @type {import('../../sim/SimulationApi.js').SimulationApi} */
    this.world = createWorld(mission, { difficulty });
    this.renderer = gfx.createWorldRenderer(this.world);
    this.director = audio.createDirector({ player, getViewTiles });
    this._acc = 0;
    this._subscribers = new Set();
    this.simTime = 0;
  }

  /** Subscribe to simulation events (after renderer and audio saw them). Returns unsubscribe. */
  onEvent(fn) {
    this._subscribers.add(fn);
    return () => this._subscribers.delete(fn);
  }

  /**
   * Advance by real time dt scaled by speed. Returns the simulated seconds.
   * @param {number} dt
   * @param {number} speed
   */
  advance(dt, speed) {
    this._acc += dt * speed;
    let steps = 0;
    while (this._acc >= TICK_DT && steps < MAX_STEPS_PER_FRAME) {
      this.world.step();
      this._acc -= TICK_DT;
      steps++;
    }
    if (steps === MAX_STEPS_PER_FRAME) this._acc = Math.min(this._acc, TICK_DT);
    this._dispatch();
    const simulated = steps * TICK_DT;
    this.simTime += simulated;
    this.renderer.update(simulated);
    return simulated;
  }

  /** Per-frame upkeep that also runs while paused (audio fades, voice queue). */
  idle() {
    this.director.update();
  }

  /** Run `ticks` simulation steps immediately (debug fast-forward). */
  fastForward(ticks) {
    for (let i = 0; i < ticks; i++) {
      this.world.step();
      if (i % 30 === 29) this._dispatch(true);
    }
    this._dispatch(true);
  }

  _dispatch(silent = false) {
    const events = this.world.drainEvents();
    if (!events.length) return;
    for (const e of events) {
      this.renderer.handleEvent(e);
      if (!silent) this.director.handleEvent(e);
      for (const fn of this._subscribers) fn(e);
    }
  }

  /** @returns {'running'|'won'|'lost'} */
  get status() {
    return this.world.mission ? this.world.mission.status : MISSION_STATUS.RUNNING;
  }
}
