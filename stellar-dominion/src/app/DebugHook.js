// Harmless debug / automation hook exposed as window.__sd. Used by the end-to-end tests
// to inspect the running world and fast-forward missions. It never alters game rules.

import { SCENE } from '../ui/scenes/sceneNames.js';

export class DebugHook {
  constructor() {
    this.game = null;
  }

  /** Called by the game scene on enter / exit. */
  attach(gameScene) { this.game = gameScene; }
  detach(gameScene) { if (this.game === gameScene) this.game = null; }

  /** Public facade installed on window. */
  facade(app) {
    const hook = this;
    return Object.freeze({
      get scene() { return app.scenes.currentName; },
      get world() { return hook.game ? hook.game.world : null; },
      get camera() { return hook.game ? hook.game.camera : null; },
      get selection() { return hook.game ? [...hook.game.selection.ids] : []; },
      /** Active interaction mode of the map viewport ('normal', 'attackMove', 'place', …). */
      get mode() { return hook.game ? hook.game.controller.modeName : null; },
      get gameSpeed() { return app.settings.get('gameSpeed'); },
      /** Control group n as unit ids (empty when unassigned). */
      group(n) { return hook.game ? [...(hook.game.selection.groups.get(n) || [])] : []; },
      /** Jump straight into a mission (skips menus). */
      startMission(id) { app.scenes.go(SCENE.GAME, { missionId: id }); },
      /** Run simulation ticks synchronously. */
      fastForward(ticks) { if (hook.game) hook.game.session.fastForward(ticks); },
      /** Centre the camera on tile coords. */
      centerOn(x, y) { if (hook.game) hook.game.camera.centerOnTile(x, y); },
    });
  }
}
