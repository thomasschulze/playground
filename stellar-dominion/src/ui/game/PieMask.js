// C&C-style "clock wipe" progress overlays for build icons, prerendered per step as
// crisp pixel masks (no anti-aliased arcs).

const STEPS = 48;

export class PieMask {
  /**
   * @param {(w:number, h:number) => HTMLCanvasElement} createCanvas canvas factory (gfx.createCanvas)
   */
  constructor(createCanvas, w, h, color = 'rgba(4,6,10,0.68)') {
    this.createCanvas = createCanvas;
    this.w = w;
    this.h = h;
    this.color = color;
    this._cache = new Map();
  }

  /** Canvas darkening the part of the icon that is NOT done yet (progress 0..1). */
  get(progress) {
    const step = Math.max(0, Math.min(STEPS, Math.floor(progress * STEPS)));
    let c = this._cache.get(step);
    if (!c) {
      c = this._render(step / STEPS);
      this._cache.set(step, c);
    }
    return c;
  }

  _render(done) {
    const { w, h } = this;
    const c = this.createCanvas(w, h);
    const g = c.getContext('2d');
    g.fillStyle = this.color;
    const cx = w / 2, cy = h / 2;
    for (let y = 0; y < h; y++) {
      let run = -1;
      for (let x = 0; x <= w; x++) {
        let covered = false;
        if (x < w) {
          // angle clockwise from 12 o'clock, 0..1
          const a = (Math.atan2(x + 0.5 - cx, cy - (y + 0.5)) / (Math.PI * 2) + 1) % 1;
          covered = a >= done;
        }
        if (covered && run < 0) run = x;
        if (!covered && run >= 0) { g.fillRect(run, y, x - run, 1); run = -1; }
      }
    }
    return c;
  }
}
