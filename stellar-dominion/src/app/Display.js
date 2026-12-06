// Crisp pixel scaling of the fixed 640x360 back buffer to the browser window.
// The canvas keeps its internal resolution; only its CSS size changes. The scale is chosen
// in DEVICE pixels so that every game pixel maps to a whole number of physical pixels
// whenever the window is at least twice the native size.

import { SCREEN_W, SCREEN_H } from '../data/constants.js';

export class Display {
  /**
   * @param {HTMLCanvasElement} canvas
   * @param {Window} win
   */
  constructor(canvas, win) {
    this.canvas = canvas;
    this.win = win;
    this.width = SCREEN_W;
    this.height = SCREEN_H;
    this.ctx = canvas.getContext('2d', { alpha: false });
    this.ctx.imageSmoothingEnabled = false;
    this.scale = 1;
    this._onResize = () => this.fit();
    win.addEventListener('resize', this._onResize);
    this.fit();
  }

  /** Recompute the CSS size for the current window (letterboxed by the black page). */
  fit() {
    const dpr = this.win.devicePixelRatio || 1;
    const availW = this.win.innerWidth * dpr;
    const availH = this.win.innerHeight * dpr;
    let scale = Math.min(availW / SCREEN_W, availH / SCREEN_H);
    if (scale >= 2) scale = Math.floor(scale);
    scale = Math.max(0.5, scale);
    this.scale = scale / dpr;
    this.canvas.style.width = `${Math.round(SCREEN_W * scale) / dpr}px`;
    this.canvas.style.height = `${Math.round(SCREEN_H * scale) / dpr}px`;
  }

  /** Convert client (CSS) coordinates into game pixels. */
  toGame(clientX, clientY) {
    const r = this.canvas.getBoundingClientRect();
    return {
      x: ((clientX - r.left) * SCREEN_W) / (r.width || 1),
      y: ((clientY - r.top) * SCREEN_H) / (r.height || 1),
    };
  }

  dispose() {
    this.win.removeEventListener('resize', this._onResize);
  }
}
