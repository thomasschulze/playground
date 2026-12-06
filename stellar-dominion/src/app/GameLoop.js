// requestAnimationFrame driver. Reports real frame time (clamped) to a frame callback.
// rAF does not fire while the tab is hidden, and the clamp prevents a huge catch-up
// step when the player returns.

const MAX_FRAME_DT = 0.1;

export class GameLoop {
  /**
   * @param {Window} win
   * @param {(dt:number, now:number) => void} onFrame
   */
  constructor(win, onFrame) {
    this.win = win;
    this.onFrame = onFrame;
    this._last = 0;
    this._running = false;
    this._tick = (now) => this._frame(now);
  }

  start() {
    if (this._running) return;
    this._running = true;
    this._last = 0;
    this.win.requestAnimationFrame(this._tick);
  }

  stop() {
    this._running = false;
  }

  _frame(now) {
    if (!this._running) return;
    const dt = this._last ? Math.min(MAX_FRAME_DT, (now - this._last) / 1000) : 1 / 60;
    this._last = now;
    this.onFrame(dt, now / 1000);
    this.win.requestAnimationFrame(this._tick);
  }
}
