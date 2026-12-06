// Small retained-mode widgets for menus. Each widget knows its rectangle, how to draw
// itself with the gfx UI kit and how to react to activation. Interaction state (hover,
// press, keyboard focus) is owned by WidgetGroup.

const ARROW_W = 14;

class Widget {
  constructor({ x, y, w, h, enabled = true, visible = true, tooltip = '' }) {
    Object.assign(this, { x, y, w, h, tooltip });
    this._enabled = enabled;
    this._visible = visible;
  }
  get enabled() { return typeof this._enabled === 'function' ? this._enabled() : this._enabled; }
  get visible() { return typeof this._visible === 'function' ? this._visible() : this._visible; }
  get focusable() { return this.enabled && this.visible; }
  contains(px, py) { return px >= this.x && py >= this.y && px < this.x + this.w && py < this.y + this.h; }
  /** Keyboard input while focused. Returns true when consumed (text entry etc.). */
  key(_ev) { return false; }
  /** Pointer pressed on the widget at (px, py). */
  press(_px, _py) {}
  /** Pointer dragged while pressed. */
  drag(_px, _py) {}
  /** Pointer released over the widget (a completed click). */
  activate() {}
  /** Left/right keyboard adjustment. Returns true when handled. */
  adjust(_dir) { return false; }
  draw(_ctx, _gfx, _state) {}
}

/** Push button with a text label and optional icon painter. */
export class Button extends Widget {
  /** @param {{label:string|Function, onClick:Function, active?:Function, icon?:Function, scale?:number}} opts */
  constructor(opts) {
    super({ h: 16, ...opts });
    this._label = opts.label;
    this.onClick = opts.onClick;
    this.isActive = opts.active || (() => false);
    this.icon = opts.icon || null;
    this.scale = opts.scale || 1;
  }
  get label() { return typeof this._label === 'function' ? this._label() : this._label; }
  activate() { if (this.enabled) this.onClick(); }
  draw(ctx, gfx, state) {
    const s = !this.enabled ? 'disabled' : state.pressed ? 'pressed' : this.isActive() ? 'active' : state.hover || state.focus ? 'hover' : 'normal';
    gfx.ui.button(ctx, this.x, this.y, this.w, this.h, this.icon ? '' : this.label, s, { scale: this.scale });
    if (this.icon) this.icon(ctx, this.x + (this.w >> 1), this.y + (this.h >> 1), s);
  }
}

/** Horizontal slider for values 0..1 with a caption on the left. */
export class Slider extends Widget {
  /** @param {{label:string, get:() => number, set:(v:number) => void, format?:(v:number) => string, labelW?:number}} opts */
  constructor(opts) {
    super({ h: 14, ...opts });
    this.label = opts.label;
    this.get = opts.get;
    this.set = opts.set;
    this.format = opts.format || ((v) => `${Math.round(v * 100)}%`);
    this.labelW = opts.labelW ?? 110;
  }
  _track() { return { x: this.x + this.labelW, w: this.w - this.labelW - 40 }; }
  press(px) { this._setFrom(px); }
  drag(px) { this._setFrom(px); }
  _setFrom(px) {
    const t = this._track();
    this.set(Math.max(0, Math.min(1, (px - t.x) / t.w)));
  }
  adjust(dir) { this.set(Math.max(0, Math.min(1, Math.round((this.get() + dir * 0.1) * 10) / 10))); return true; }
  draw(ctx, gfx, state) {
    const c = gfx.palette;
    const hot = state.hover || state.focus || state.pressed;
    gfx.font.draw(ctx, this.label, this.x, this.y + 3, { color: hot ? c.white : c.text, shadow: '#05070a' });
    const t = this._track();
    gfx.ui.bar(ctx, t.x, this.y + 3, t.w, 8, this.get(), hot ? c.amber : c.amberDim, { segment: 4 });
    const kx = t.x + Math.round(this.get() * (t.w - 1));
    ctx.fillStyle = '#05070a'; ctx.fillRect(kx - 2, this.y + 1, 5, 12);
    ctx.fillStyle = hot ? c.white : c.edgeLight; ctx.fillRect(kx - 1, this.y + 2, 3, 10);
    gfx.font.draw(ctx, this.format(this.get()), this.x + this.w, this.y + 3, { color: c.amber, align: 'right', shadow: '#05070a' });
  }
}

/** Option picker: "< value >" cycling through a list of {label, value}. */
export class Choice extends Widget {
  /** @param {{label:string, options:{label:string,value:any}[], get:() => any, set:(v:any) => void, labelW?:number}} opts */
  constructor(opts) {
    super({ h: 14, ...opts });
    this.label = opts.label;
    this.options = opts.options;
    this.get = opts.get;
    this.set = opts.set;
    this.labelW = opts.labelW ?? 110;
    this._pressDir = 1;
  }
  _index() { return Math.max(0, this.options.findIndex((o) => o.value === this.get())); }
  press(px) { this._pressDir = px < this.x + this.labelW + ARROW_W ? -1 : 1; }
  activate() { this.adjust(this._pressDir); }
  adjust(dir) {
    const n = this.options.length;
    this.set(this.options[(this._index() + dir + n) % n].value);
    return true;
  }
  draw(ctx, gfx, state) {
    const c = gfx.palette;
    const hot = state.hover || state.focus || state.pressed;
    gfx.font.draw(ctx, this.label, this.x, this.y + 3, { color: hot ? c.white : c.text, shadow: '#05070a' });
    const bx = this.x + this.labelW, bw = this.w - this.labelW;
    gfx.ui.panel(ctx, bx, this.y, bw, this.h, 'inset');
    gfx.font.draw(ctx, '<', bx + 5, this.y + 3, { color: hot ? c.amber : c.amberDim });
    gfx.font.draw(ctx, '>', bx + bw - 9, this.y + 3, { color: hot ? c.amber : c.amberDim });
    gfx.font.draw(ctx, this.options[this._index()].label, bx + (bw >> 1), this.y + 3, { color: hot ? c.white : c.amber, align: 'center' });
  }
}

/** Single-line upper-case text input (mission codes). */
export class TextField extends Widget {
  /** @param {{maxLength:number, allowed:RegExp, onSubmit:(text:string) => void, placeholder?:string}} opts */
  constructor(opts) {
    super({ h: 16, ...opts });
    this.value = '';
    this.maxLength = opts.maxLength;
    this.allowed = opts.allowed;
    this.onSubmit = opts.onSubmit;
    this.placeholder = opts.placeholder || '';
  }
  /** Feed a keydown event. Returns true when consumed. */
  key(ev) {
    if (ev.code === 'Backspace') { this.value = this.value.slice(0, -1); return true; }
    if (ev.code === 'Enter' || ev.code === 'NumpadEnter') { this.onSubmit(this.value); return true; }
    const ch = (ev.key || '').toUpperCase();
    if (ch.length === 1 && this.allowed.test(ch) && this.value.length < this.maxLength) { this.value += ch; return true; }
    return false;
  }
  activate() { this.onSubmit(this.value); }
  draw(ctx, gfx, state) {
    const c = gfx.palette;
    gfx.ui.panel(ctx, this.x, this.y, this.w, this.h, 'screen');
    const txt = this.value || (state.focus ? '' : this.placeholder);
    gfx.font.draw(ctx, txt, this.x + 6, this.y + 4, { color: this.value ? c.cyan : c.cyanDim });
    if (state.focus && Math.floor(state.time * 2) % 2 === 0) {
      const cx = this.x + 6 + gfx.font.measure(this.value) + 2;
      ctx.fillStyle = c.cyan;
      ctx.fillRect(cx, this.y + 3, 4, 9);
    }
  }
}

/**
 * Owns a list of widgets: hover, press, drag, keyboard focus and UI sounds.
 * Composite – a scene forwards input to the group and draws it.
 */
export class WidgetGroup {
  /** @param {{hover?:Function, click?:Function}} feedback UI sound callbacks */
  constructor(feedback = {}) {
    this.widgets = [];
    this.feedback = feedback;
    this.hover = null;
    this.pressed = null;
    this.focus = null;
    this.time = 0;
  }

  add(widget) {
    this.widgets.push(widget);
    return widget;
  }

  clear() {
    this.widgets = [];
    this.hover = this.pressed = this.focus = null;
  }

  update(dt) { this.time += dt; }

  _visible() { return this.widgets.filter((w) => w.visible); }

  _at(x, y) {
    const list = this._visible();
    for (let i = list.length - 1; i >= 0; i--) if (list[i].contains(x, y)) return list[i];
    return null;
  }

  /** Handle an input event. Returns true when a widget consumed it. */
  handle(ev) {
    switch (ev.kind) {
      case 'pointermove': {
        if (this.pressed) { this.pressed.drag(ev.x, ev.y); return true; }
        const w = this._at(ev.x, ev.y);
        const target = w && w.enabled ? w : null;
        if (target !== this.hover) {
          this.hover = target;
          if (target) { this.focus = target; this.feedback.hover?.(); }
        }
        return !!w;
      }
      case 'pointerdown': {
        if (ev.button !== 0) return false;
        const w = this._at(ev.x, ev.y);
        if (!w) return false;
        if (!w.enabled) return true;
        this.pressed = w;
        this.focus = w;
        w.press(ev.x, ev.y);
        return true;
      }
      case 'pointerup': {
        if (ev.button !== 0 || !this.pressed) return false;
        const w = this.pressed;
        this.pressed = null;
        if (w.contains(ev.x, ev.y)) { this.feedback.click?.(); w.activate(); }
        return true;
      }
      case 'cancel':
        this.pressed = null;
        return false;
      case 'keydown':
        return this._key(ev);
      default:
        return false;
    }
  }

  _key(ev) {
    if (this.focus && this.focus.visible && this.focus.key(ev)) return true;
    const list = this._visible().filter((w) => w.focusable);
    if (!list.length) return false;
    const i = list.indexOf(this.focus);
    if (ev.code === 'ArrowDown' || ev.code === 'ArrowUp') {
      const dir = ev.code === 'ArrowDown' ? 1 : -1;
      this.focus = list[(i + dir + list.length) % list.length];
      if (i < 0) this.focus = list[dir > 0 ? 0 : list.length - 1];
      this.feedback.hover?.();
      return true;
    }
    if ((ev.code === 'ArrowLeft' || ev.code === 'ArrowRight') && this.focus && list.includes(this.focus)) {
      if (this.focus.adjust(ev.code === 'ArrowRight' ? 1 : -1)) { this.feedback.hover?.(); return true; }
    }
    if ((ev.code === 'Enter' || ev.code === 'Space' || ev.code === 'NumpadEnter') && this.focus && list.includes(this.focus)) {
      this.feedback.click?.();
      this.focus.activate();
      return true;
    }
    return false;
  }

  /** Tooltip of the hovered widget, if any. */
  get tooltip() { return this.hover ? this.hover.tooltip : ''; }

  draw(ctx, gfx) {
    for (const w of this._visible()) {
      w.draw(ctx, gfx, { hover: w === this.hover, pressed: w === this.pressed, focus: w === this.focus, time: this.time });
    }
  }
}
