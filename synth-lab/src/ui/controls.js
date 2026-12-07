// Small custom controls shared by the views: segmented control, switch, select field, vertical fader, level meter, slider,
// number field, and the controls that are built from a parameter definition (`createParamSlider`, `createParamFader`,
// `createParamField`): their label, bounds and options all come from the ParamDef, the same one the model validates with.
// Layer convention (see dom.js): `set` on a control only shows a value and never fires `onChange`.

import { h } from './dom.js';
import { clamp } from '../domain/math.js';
import { optionLabel } from '../domain/param-def.js';

/**
 * A row of mutually exclusive buttons (role="radiogroup"). Arrow keys move the selection.
 * @param {{label: string, options: readonly {id: string, label: string}[], value: string, onChange: (id: string) => void}} options
 * @returns {{element: HTMLElement, set: (id: string) => void}}
 */
export function createSegmented({ label, options, value, onChange }) {
  const buttons = new Map(options.map((option) => [option.id, h('button', {
    type: 'button', role: 'radio', class: 'seg', text: option.label, dataset: { id: option.id },
  })]));
  const element = h('div', { class: 'segmented', role: 'radiogroup', 'aria-label': label }, [...buttons.values()]);
  let current = value;

  function show(id) {
    current = id;
    for (const [key, button] of buttons) {
      button.setAttribute('aria-checked', String(key === id));
      button.tabIndex = key === id ? 0 : -1;
    }
  }
  const choose = (id) => { if (id !== current) { show(id); onChange(id); } };

  for (const [id, button] of buttons) {
    button.addEventListener('click', () => choose(id));
    button.addEventListener('keydown', (event) => {
      const step = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[event.key];
      if (!step) return;
      event.preventDefault();
      const ids = options.map((o) => o.id);
      const next = ids[(ids.indexOf(current) + step + ids.length) % ids.length];
      choose(next);
      buttons.get(next).focus();
    });
  }
  show(value);
  return { element, set: show };
}

/**
 * An on/off switch with a text label (role="switch").
 * @param {{label: string, value: boolean, onChange: (value: boolean) => void, hint?: string}} options
 * @returns {{element: HTMLElement, set: (value: boolean) => void}}
 */
export function createSwitch({ label, value, onChange, hint }) {
  const element = h('button', { type: 'button', role: 'switch', class: 'switch', 'aria-label': label, title: hint },
    h('span', { class: 'switch-track' }, h('span', { class: 'switch-thumb' })),
    h('span', { class: 'switch-label', text: label }));
  let current = value;
  const show = (next) => { current = next; element.setAttribute('aria-checked', String(next)); };
  element.addEventListener('click', () => { show(!current); onChange(current); });
  show(value);
  return { element, set: show };
}

/**
 * A labelled <select>. Option values are strings; `onChange` gets the chosen id.
 * @param {{label: string, options: readonly {id: string, label: string}[], value: string, onChange: (id: string) => void, compact?: boolean}} options
 * @returns {{element: HTMLElement, set: (id: string) => void}}
 */
export function createSelect({ label, options, value, onChange, compact = false }) {
  const select = h('select', { 'aria-label': label, onChange: () => onChange(select.value) },
    options.map((o) => h('option', { value: o.id, text: o.label })));
  select.value = String(value);
  const element = h('label', { class: `field${compact ? ' compact' : ''}` }, h('span', { class: 'field-label', text: label }), select);
  return { element, set: (id) => { select.value = String(id); } };
}

const FADER_STEP_DB = 1;
const FADER_COARSE_DB = 6;

/**
 * A vertical fader (role="slider"): drag, wheel, arrow keys, double-click resets to `reset`.
 * @param {{label: string, min: number, max: number, value: number, reset: number, onChange: (value: number) => void,
 *   format: (value: number) => string}} options
 * @returns {{element: HTMLElement, set: (value: number) => void}}
 */
export function createFader({ label, min, max, value, reset, onChange, format }) {
  const thumb = h('div', { class: 'fader-thumb' });
  const track = h('div', { class: 'fader-track' }, h('div', { class: 'fader-fill' }), thumb);
  const element = h('div', { class: 'fader', role: 'slider', tabindex: 0, 'aria-label': label, 'aria-orientation': 'vertical',
    'aria-valuemin': min, 'aria-valuemax': max }, track);
  let current = value;

  function draw() {
    const unit = (current - min) / (max - min);
    element.style.setProperty('--fader', String(unit));
    element.setAttribute('aria-valuenow', String(current));
    element.setAttribute('aria-valuetext', format(current));
  }
  function move(next) {
    const clamped = clamp(Math.round(next * 10) / 10, min, max);
    if (clamped === current) return;
    current = clamped;
    draw();
    onChange(current);
  }
  const fromPointer = (event) => {
    const box = track.getBoundingClientRect();
    return min + clamp(1 - (event.clientY - box.top) / box.height, 0, 1) * (max - min);
  };

  let dragging = false;
  element.addEventListener('pointerdown', (event) => {
    if (event.button !== 0) return;
    dragging = true;
    element.setPointerCapture(event.pointerId);
    element.focus();
    move(fromPointer(event));
    event.preventDefault();
  });
  element.addEventListener('pointermove', (event) => { if (dragging) move(fromPointer(event)); });
  const end = () => { dragging = false; };
  element.addEventListener('pointerup', end);
  element.addEventListener('pointercancel', end);
  element.addEventListener('wheel', (event) => { event.preventDefault(); move(current + (event.deltaY < 0 ? 1 : -1) * FADER_STEP_DB); }, { passive: false });
  element.addEventListener('dblclick', () => { current = NaN; move(reset); });
  element.addEventListener('keydown', (event) => {
    const delta = { ArrowUp: FADER_STEP_DB, ArrowRight: FADER_STEP_DB, ArrowDown: -FADER_STEP_DB, ArrowLeft: -FADER_STEP_DB,
      PageUp: FADER_COARSE_DB, PageDown: -FADER_COARSE_DB }[event.key];
    if (event.key === 'Home') { event.preventDefault(); move(max); return; }
    if (event.key === 'End') { event.preventDefault(); move(min); return; }
    if (delta === undefined) return;
    event.preventDefault();
    move(current + delta * (event.shiftKey ? FADER_COARSE_DB : 1));
  });

  draw();
  return { element, set(next) { if (next !== current) { current = next; draw(); } } };
}

/** Loudness shown on a meter: the RMS-like meter value 0..1, spread so quiet signals are still visible. */
export const meterDisplay = (level) => clamp(Math.pow(clamp(level, 0, 1), 0.5), 0, 1);

/**
 * A level meter bar. `set(level)` takes the 0..1 value of the audio meter.
 * @param {{vertical?: boolean, label: string}} options
 * @returns {{element: HTMLElement, set: (level: number) => void}}
 */
export function createMeter({ vertical = true, label }) {
  const bar = h('div', { class: 'meter-bar' });
  const element = h('div', { class: `meter ${vertical ? 'vertical' : 'horizontal'}`, role: 'meter', 'aria-label': label,
    'aria-valuemin': 0, 'aria-valuemax': 1, 'aria-valuenow': 0 }, bar);
  let shown = -1;
  return {
    element,
    set(level) {
      const next = Math.round(meterDisplay(level) * 100) / 100;
      if (next === shown) return;
      shown = next;
      element.style.setProperty('--level', String(next));
      element.setAttribute('aria-valuenow', String(next));
    },
  };
}

/**
 * A labelled horizontal slider with a value readout.
 * @param {{label: string, min: number, max: number, step: number, value: number, format: (value: number) => string,
 *   onChange: (value: number) => void, hideLabel?: boolean}} options
 * @returns {{element: HTMLElement, set: (value: number) => void}}
 */
export function createSlider({ label, min, max, step, value, format, onChange, hideLabel = false }) {
  const output = h('output', { text: format(value) });
  const input = h('input', { type: 'range', min, max, step, value, 'aria-label': label });
  input.addEventListener('input', () => {
    const next = Number(input.value);
    output.textContent = format(next);
    onChange(next);
  });
  const element = h('label', { class: 'field slider' }, hideLabel ? null : h('span', { class: 'field-label', text: label }), input, output);
  return {
    element,
    set(next) {
      input.value = String(next);
      output.textContent = format(next);
    },
  };
}

/**
 * A labelled number field for whole numbers; `onChange` fires when the user commits a value (blur or Enter).
 * @param {{label: string, min: number, max: number, value: number, onChange: (value: number) => void, hint?: string}} options
 * @returns {{element: HTMLElement, set: (value: number) => void}}
 */
export function createNumber({ label, min, max, value, onChange, hint }) {
  const input = h('input', { type: 'number', class: 'number', min, max, step: 1, value, 'aria-label': label, title: hint,
    onChange: () => { const next = Number(input.value); if (Number.isFinite(next)) onChange(next); } });
  const element = h('label', { class: 'field compact' }, h('span', { class: 'field-label', text: label }), input);
  return { element, set(next) { if (document.activeElement !== input) input.value = String(next); } };
}

/** @typedef {import('../domain/param-def.js').ParamDef} ParamDef */

/**
 * A slider for a range definition: bounds, step and (unless given) the label come from `def`.
 * @param {ParamDef} def
 * @param {{value: number, format: (value: number) => string, onChange: (value: number) => void, label?: string, hideLabel?: boolean}} options
 */
export function createParamSlider(def, { value, format, onChange, label = def.label, hideLabel = false }) {
  return createSlider({ label, min: def.min, max: def.max, step: def.step, value, format, onChange, hideLabel });
}

/**
 * A vertical fader for a range definition (`reset` is the double-click value, 0 unless given).
 * @param {{min: number, max: number, label: string}} def
 * @param {{label?: string, value: number, format: (value: number) => string, onChange: (value: number) => void, reset?: number}} options
 */
export function createParamFader(def, { label = def.label, value, format, onChange, reset = 0 }) {
  return createFader({ label, min: def.min, max: def.max, value, reset, format, onChange });
}

/** A whole-number range this small is chosen from a list instead of typed. */
const MAX_LIST_CHOICES = 8;
const percent = (v) => `${Math.round(v * 100)}%`;
const signed = (n) => (n > 0 ? `+${n}` : n < 0 ? `−${Math.abs(n)}` : '0');

/**
 * The control for one parameter definition, derived from it: a select for options and for a short whole-number range, a number
 * field for a long one, a slider for a continuous one. Its label, bounds and options all come from `def`.
 * @param {ParamDef} def
 * @param {{value: any, onChange: (value: any) => void, format?: (value: number) => string}} options
 * @returns {{element: HTMLElement, set: (value: any) => void}}
 */
export function createParamField(def, { value, onChange, format = percent }) {
  if (def.kind === 'toggle') throw new RangeError(`createParamField has no control for the toggle "${def.id}"`);
  if (def.kind === 'select') {
    const field = createSelect({ label: def.label, compact: true, options: def.options.map((o) => ({ id: String(o), label: optionLabel(def, o) })),
      value: String(value), onChange: (v) => onChange(typeof def.options[0] === 'number' ? Number(v) : v) });
    return { element: field.element, set: (v) => field.set(String(v)) };
  }
  if (def.kind === 'range' && def.integer && def.max - def.min < MAX_LIST_CHOICES) {
    const values = Array.from({ length: def.max - def.min + 1 }, (_, i) => def.min + i);
    const field = createSelect({ label: def.label, compact: true, options: values.map((n) => ({ id: String(n), label: signed(n) })), value: String(value), onChange: (v) => onChange(Number(v)) });
    return { element: field.element, set: (v) => field.set(String(v)) };
  }
  if (def.kind === 'range' && def.integer) return createNumber({ label: def.label, min: def.min, max: def.max, value, onChange });
  return createParamSlider(def, { value, format, onChange });
}
