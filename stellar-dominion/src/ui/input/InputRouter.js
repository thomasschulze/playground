// Normalises mouse, touch and keyboard input into game-space events and forwards them to a
// single sink (the scene manager). Also keeps the current pointer / key state that scenes
// may poll (edge scrolling, held arrow keys).
//
// Event shape: { kind, x, y, button, key, code, ctrl, shift, alt, deltaY, dx, dy, pointerType }
//   kind: 'pointerdown' | 'pointermove' | 'pointerup' | 'dblclick' | 'wheel'
//         | 'keydown' | 'keyup' | 'pan' | 'cancel'
import { SCREEN_W, SCREEN_H } from '../../data/constants.js';

const DOUBLE_CLICK_TIME = 0.35;
const DOUBLE_CLICK_DIST = 6;
const LONG_PRESS_TIME = 550;
const TOUCH_SLOP = 10;
/** Keys whose browser default must not fire while the game has focus. */
const SWALLOWED_KEYS = new Set(['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space', 'F1', 'Tab', 'Home', 'Backspace']);

export class InputRouter {
  /**
   * @param {HTMLCanvasElement} canvas
   * @param {Window} win
   * @param {(clientX:number, clientY:number) => {x:number,y:number}} toGame
   * @param {(ev:import('../scenes/Scene.js').InputEvent) => void} sink
   */
  constructor(canvas, win, toGame, sink) {
    this.canvas = canvas;
    this.win = win;
    this.toGame = toGame;
    this.sink = sink;
    /** Current pointer state in game pixels. */
    this.pointer = { x: 320, y: 180, inside: false, buttons: new Set(), type: 'mouse' };
    /** Codes of keys currently held. */
    this.keys = new Set();
    this._lastClick = { t: -1, x: 0, y: 0 };
    this._downAt = null;
    this._touches = new Map();
    this._longPress = null;
    this._panning = false;
    this._listeners = [];
    this._bind();
  }

  _on(target, type, fn, opts) {
    target.addEventListener(type, fn, opts);
    this._listeners.push(() => target.removeEventListener(type, fn, opts));
  }

  _bind() {
    const c = this.canvas;
    this._on(c, 'pointerdown', (e) => this._pointerDown(e));
    this._on(this.win, 'pointermove', (e) => this._pointerMove(e));
    this._on(this.win, 'pointerup', (e) => this._pointerUp(e));
    this._on(this.win, 'pointercancel', (e) => this._pointerCancel(e));
    this._on(c, 'pointerleave', () => { this.pointer.inside = false; });
    this._on(c, 'pointerenter', () => { this.pointer.inside = true; });
    this._on(c, 'contextmenu', (e) => e.preventDefault());
    this._on(c, 'wheel', (e) => {
      e.preventDefault();
      const p = this.toGame(e.clientX, e.clientY);
      this._emit({ kind: 'wheel', x: p.x, y: p.y, deltaY: Math.sign(e.deltaY) });
    }, { passive: false });
    this._on(this.win, 'keydown', (e) => this._key(e, 'keydown'));
    this._on(this.win, 'keyup', (e) => this._key(e, 'keyup'));
    this._on(this.win, 'blur', () => { this.keys.clear(); this.pointer.buttons.clear(); });
  }

  dispose() {
    for (const off of this._listeners) off();
    this._listeners = [];
  }

  _emit(ev) {
    this.sink({ button: 0, key: '', code: '', ctrl: false, shift: false, alt: false, deltaY: 0, dx: 0, dy: 0, pointerType: this.pointer.type, ...ev });
  }

  _updatePointer(e) {
    const p = this.toGame(e.clientX, e.clientY);
    this.pointer.x = p.x;
    this.pointer.y = p.y;
    this.pointer.type = e.pointerType || 'mouse';
    this.pointer.inside = p.x >= 0 && p.y >= 0 && p.x < SCREEN_W && p.y < SCREEN_H;
    return p;
  }

  // ---------------------------------------------------------------- mouse / pen

  _pointerDown(e) {
    e.preventDefault();
    this.canvas.focus?.({ preventScroll: true });
    if (e.pointerType === 'touch') { this._touchDown(e); return; }
    const p = this._updatePointer(e);
    this.pointer.buttons.add(e.button);
    this.canvas.setPointerCapture?.(e.pointerId);
    this._downAt = { x: p.x, y: p.y, button: e.button };
    this._emit({ kind: 'pointerdown', x: p.x, y: p.y, button: e.button, ctrl: e.ctrlKey, shift: e.shiftKey, alt: e.altKey });
  }

  _pointerMove(e) {
    if (e.pointerType === 'touch') { this._touchMove(e); return; }
    const p = this._updatePointer(e);
    this._emit({ kind: 'pointermove', x: p.x, y: p.y, ctrl: e.ctrlKey, shift: e.shiftKey });
  }

  _pointerUp(e) {
    if (e.pointerType === 'touch') { this._touchUp(e); return; }
    if (!this.pointer.buttons.has(e.button)) return;
    const p = this._updatePointer(e);
    this.pointer.buttons.delete(e.button);
    this._emit({ kind: 'pointerup', x: p.x, y: p.y, button: e.button, ctrl: e.ctrlKey, shift: e.shiftKey, alt: e.altKey });
    if (e.button === 0) this._detectDoubleClick(p, e.timeStamp / 1000);
    this._downAt = null;
  }

  _pointerCancel(e) {
    if (e.pointerType === 'touch') { this._touchUp(e, true); return; }
    this.pointer.buttons.clear();
    this._emit({ kind: 'cancel', x: this.pointer.x, y: this.pointer.y });
  }

  _detectDoubleClick(p, t) {
    const d = this._downAt;
    if (d && Math.hypot(d.x - p.x, d.y - p.y) > DOUBLE_CLICK_DIST) return; // was a drag
    const last = this._lastClick;
    if (t - last.t < DOUBLE_CLICK_TIME && Math.hypot(last.x - p.x, last.y - p.y) < DOUBLE_CLICK_DIST) {
      this._emit({ kind: 'dblclick', x: p.x, y: p.y });
      this._lastClick = { t: -1, x: 0, y: 0 };
    } else {
      this._lastClick = { t, x: p.x, y: p.y };
    }
  }

  // ---------------------------------------------------------------- touch

  _touchDown(e) {
    const p = this._updatePointer(e);
    this._touches.set(e.pointerId, { x: p.x, y: p.y, sx: p.x, sy: p.y });
    if (this._touches.size === 1) {
      this._panning = false;
      this._emit({ kind: 'pointermove', x: p.x, y: p.y });
      this._emit({ kind: 'pointerdown', x: p.x, y: p.y, button: 0 });
      this._downAt = { x: p.x, y: p.y, button: 0 };
      this._longPress = this.win.setTimeout(() => {
        this._longPress = null;
        this._emit({ kind: 'cancel', x: p.x, y: p.y });
        this._emit({ kind: 'pointerdown', x: p.x, y: p.y, button: 2 });
        this._emit({ kind: 'pointerup', x: p.x, y: p.y, button: 2 });
        this._downAt = null;
      }, LONG_PRESS_TIME);
    } else if (this._touches.size === 2) {
      this._clearLongPress();
      if (this._downAt) this._emit({ kind: 'cancel', x: p.x, y: p.y });
      this._downAt = null;
      this._panning = true;
    }
  }

  _touchMove(e) {
    const t = this._touches.get(e.pointerId);
    if (!t) return;
    const p = this._updatePointer(e);
    const prev = this._centroid();
    t.x = p.x; t.y = p.y;
    if (this._panning) {
      const now = this._centroid();
      this._emit({ kind: 'pan', x: now.x, y: now.y, dx: now.x - prev.x, dy: now.y - prev.y });
      return;
    }
    if (Math.hypot(t.x - t.sx, t.y - t.sy) > TOUCH_SLOP) this._clearLongPress();
    if (this._downAt) this._emit({ kind: 'pointermove', x: p.x, y: p.y });
  }

  _touchUp(e, cancelled = false) {
    const t = this._touches.get(e.pointerId);
    if (!t) return;
    this._touches.delete(e.pointerId);
    this._clearLongPress();
    if (this._panning) {
      if (this._touches.size === 0) this._panning = false;
      return;
    }
    if (this._downAt) {
      this._emit({ kind: cancelled ? 'cancel' : 'pointerup', x: t.x, y: t.y, button: 0 });
      if (!cancelled) this._detectDoubleClick({ x: t.x, y: t.y }, e.timeStamp / 1000);
      this._downAt = null;
    }
  }

  _centroid() {
    let x = 0, y = 0;
    for (const t of this._touches.values()) { x += t.x; y += t.y; }
    const n = Math.max(1, this._touches.size);
    return { x: x / n, y: y / n };
  }

  _clearLongPress() {
    if (this._longPress !== null) this.win.clearTimeout(this._longPress);
    this._longPress = null;
  }

  // ---------------------------------------------------------------- keyboard

  _key(e, kind) {
    if (kind === 'keydown') this.keys.add(e.code); else this.keys.delete(e.code);
    const isDigitCombo = (e.ctrlKey || e.metaKey) && /^Digit[0-9]$/.test(e.code);
    if (SWALLOWED_KEYS.has(e.code) || isDigitCombo) e.preventDefault();
    this._emit({ kind, key: e.key, code: e.code, ctrl: e.ctrlKey || e.metaKey, shift: e.shiftKey, alt: e.altKey, repeat: e.repeat, x: this.pointer.x, y: this.pointer.y });
  }
}
