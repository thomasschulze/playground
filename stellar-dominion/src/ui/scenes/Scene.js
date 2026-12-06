// Base scene: no-op lifecycle hooks. Every scene receives the shared services object
// through the constructor (built once by app/App.js).

// Ports: what ui needs from the app layer, declared here so ui never depends on app
// classes (app/Settings.js, app/CampaignProgress.js, … implement these shapes).

/**
 * @typedef {object} SettingsPort  persisted user settings
 * @property {(key:string) => any} get
 * @property {(key:string, value:any) => void} set
 * @property {(direction:1|-1) => number} stepGameSpeed  one notch faster / slower; returns the new speed
 */

/**
 * @typedef {object} ProgressPort  campaign state
 * @property {boolean} started                      any progress beyond a fresh campaign
 * @property {(id:number) => boolean} isUnlocked
 * @property {(id:number) => boolean} isConquered
 * @property {(id:number) => number} bestRating     0 = never won, 1..3 stars
 * @property {() => number} nextTarget              first unlocked, unconquered mission
 * @property {(id:number, rating?:number) => void} conquer
 * @property {(id:number) => string} codeFor        mission code shown on the briefing
 * @property {(code:string) => number|null} redeemCode unlocked mission id or null
 * @property {() => void} reset
 */

/**
 * @typedef {object} SceneNavigator
 * @property {(name:import('./sceneNames.js').SceneName, params?:object, opts?:{instant?:boolean}) => void} go
 */

/**
 * @typedef {object} DebugPort  automation hook; the active game scene registers itself
 * @property {(gameScene:object) => void} attach
 * @property {(gameScene:object) => void} detach
 */

/**
 * @typedef {object} Services
 * @property {import('../../gfx/index.js').Graphics} gfx  drawing facade
 * @property {ReturnType<import('../../audio/index.js').createAudio>} audio  audio facade
 * @property {SettingsPort} settings
 * @property {ProgressPort} progress
 * @property {SceneNavigator} scenes
 * @property {import('../input/InputRouter.js').InputRouter} input  polled pointer / key state
 * @property {object[]} missions  MISSIONS (src/data/missions.js)
 * @property {boolean} storagePersistent  whether settings/progress survive a reload
 * @property {DebugPort} [debug]
 */

/**
 * Normalised input event (see InputRouter).
 * @typedef {object} InputEvent
 * @property {'pointerdown'|'pointermove'|'pointerup'|'dblclick'|'wheel'|'keydown'|'keyup'|'pan'|'cancel'} kind
 * @property {number} [x]  game pixels
 * @property {number} [y]
 * @property {number} [button]  0 left, 2 right
 * @property {string} [key]
 * @property {string} [code]
 * @property {boolean} [ctrl]
 * @property {boolean} [shift]
 * @property {boolean} [alt]
 * @property {number} [deltaY]  wheel
 * @property {number} [dx]  pan
 * @property {number} [dy]
 * @property {string} [pointerType]
 */

export class Scene {
  /** @param {Services} services */
  constructor(services) {
    this.services = services;
    this.time = 0;
  }

  /** Called when the scene becomes active. */
  enter() {}
  /** Called when the scene is replaced. */
  exit() {}
  /** Advance animations; dt in seconds. */
  update(dt) { this.time += dt; }
  /** Draw the full SCREEN_W×SCREEN_H frame. */
  draw(_ctx) {}
  /** Handle a normalised input event. @param {InputEvent} _ev */
  onInput(_ev) {}
  /** Cursor kind to draw at the pointer (see gfx.ui.cursor). */
  cursor() { return 'default'; }
}
