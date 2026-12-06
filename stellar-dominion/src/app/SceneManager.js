// Owns the active scene and performs fade-through-black transitions between scenes.
// Scenes are created through registered factories so the manager stays ignorant of
// concrete scene classes (they are registered by the composition root).

const FADE_TIME = 0.28;

export class SceneManager {
  constructor() {
    /** @type {Map<string, (params:object) => import('../ui/scenes/Scene.js').Scene>} */
    this._factories = new Map();
    this.current = null;
    this.currentName = null;
    this._pending = null;
    this._fade = 0;     // 0 = clear, 1 = black
    this._fadeDir = 0;  // +1 fading out, -1 fading in
  }

  /**
   * Register a scene factory under a name.
   * @param {import('../ui/scenes/sceneNames.js').SceneName} name
   * @param {(params:object) => import('../ui/scenes/Scene.js').Scene} factory
   */
  register(name, factory) {
    this._factories.set(name, factory);
  }

  /**
   * Switch to a scene. `instant` skips the fade (used at boot).
   * @param {import('../ui/scenes/sceneNames.js').SceneName} name
   * @param {object} [params] the scene's parameter object (see sceneNames.js typedefs)
   */
  go(name, params = {}, { instant = false } = {}) {
    if (!this._factories.has(name)) throw new Error(`Unknown scene: ${name}`);
    this._pending = { name, params };
    if (instant || !this.current) {
      this._swap();
      this._fade = instant ? 0 : 1;
      this._fadeDir = instant ? 0 : -1;
    } else {
      this._fadeDir = 1;
    }
  }

  get transitioning() {
    return this._fadeDir !== 0;
  }

  update(dt) {
    if (this._fadeDir > 0) {
      this._fade = Math.min(1, this._fade + dt / FADE_TIME);
      if (this._fade >= 1) {
        this._swap();
        this._fadeDir = -1;
      }
    } else if (this._fadeDir < 0) {
      this._fade = Math.max(0, this._fade - dt / FADE_TIME);
      if (this._fade <= 0) this._fadeDir = 0;
    }
    if (this.current) this.current.update(dt);
  }

  draw(ctx, w, h) {
    if (this.current) this.current.draw(ctx);
    if (this._fade > 0) {
      // stepped fade looks more "pixel" than a smooth alpha ramp
      ctx.fillStyle = `rgba(0,0,0,${Math.round(this._fade * 8) / 8})`;
      ctx.fillRect(0, 0, w, h);
    }
  }

  /** Route an input event to the active scene (ignored while fading out). */
  input(ev) {
    if (this._fadeDir > 0 || !this.current) return;
    this.current.onInput(ev);
  }

  cursor() {
    return this.current ? this.current.cursor() : 'default';
  }

  _swap() {
    const { name, params } = this._pending;
    this._pending = null;
    if (this.current) this.current.exit();
    this.current = this._factories.get(name)(params);
    this.currentName = name;
    this.current.enter();
  }
}
