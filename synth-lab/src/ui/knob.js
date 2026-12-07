// A rotary knob drawn in SVG. Drag vertically, use the wheel or the arrow keys; double-click resets to the default.
// It is a role="slider", so assistive technology reads its label, value and range.

import { h, s } from './dom.js';
import { clamp } from '../domain/math.js';

/** Knob position 0..1 of a range value (log-scaled when the definition says so). Symmetric with `fromNormalized`. */
export function toNormalized(def, value) {
  const v = clamp(value, def.min, def.max);
  return def.scale === 'log'
    ? Math.log(v / def.min) / Math.log(def.max / def.min)
    : (v - def.min) / (def.max - def.min);
}

/** The range value at knob position `normalized` (0..1). */
export function fromNormalized(def, normalized) {
  const u = clamp(normalized, 0, 1);
  return def.scale === 'log' ? def.min * Math.pow(def.max / def.min, u) : def.min + u * (def.max - def.min);
}

const SWEEP_DEGREES = 270;
const START_DEGREES = -135;
const DRAG_UNITS_PER_PIXEL = 1 / 160;
const FINE_FACTOR = 0.2;
const KEY_STEP = 0.02;
const COARSE_KEY_STEP = 0.1;
const WHEEL_STEP = 0.02;

/** Keyboard/wheel step on the 0..1 knob travel. `direction` is +1 or -1, `coarse` selects the bigger step. */
export function nudgeUnit(unit, direction, coarse = false) {
  return clamp(unit + direction * (coarse ? COARSE_KEY_STEP : KEY_STEP), 0, 1);
}

const polar = (centre, radius, degrees) => {
  const radians = ((degrees - 90) * Math.PI) / 180;
  return [centre + radius * Math.cos(radians), centre + radius * Math.sin(radians)];
};

function arcPath(centre, radius, fromDegrees, toDegrees) {
  const [x1, y1] = polar(centre, radius, fromDegrees);
  const [x2, y2] = polar(centre, radius, toDegrees);
  const large = Math.abs(toDegrees - fromDegrees) > 180 ? 1 : 0;
  return `M ${x1.toFixed(2)} ${y1.toFixed(2)} A ${radius} ${radius} 0 ${large} ${toDegrees > fromDegrees ? 1 : 0} ${x2.toFixed(2)} ${y2.toFixed(2)}`;
}

/**
 * @param {object} options
 * @param {import('../domain/param-def.js').ParamDef} options.def  a 'range' definition
 * @param {number} options.value
 * @param {(value: number) => void} options.onChange  called for every user change while dragging
 * @param {string} [options.label]  defaults to the definition's label
 * @param {(value: number) => string} [options.format]  text of the value readout
 * @param {boolean} [options.small]
 * @returns {{element: HTMLElement, set: (value: number) => void}}
 */
export function createKnob({ def, value, onChange, label = def.label, format = defaultFormat(def), small = false }) {
  const size = small ? 34 : 44;
  const centre = size / 2;
  const radius = centre - 4;
  const bipolar = def.min < 0 && def.max > 0;
  const zeroUnit = bipolar ? toNormalized(def, 0) : 0;
  const unitDegrees = (unit) => START_DEGREES + unit * SWEEP_DEGREES;

  const track = s('path', { class: 'knob-track', d: arcPath(centre, radius, START_DEGREES, START_DEGREES + SWEEP_DEGREES) });
  const arc = s('path', { class: 'knob-arc' });
  const pointer = s('line', { class: 'knob-pointer', x1: centre, y1: centre, x2: centre, y2: 6 });
  const svg = s('svg', { viewBox: `0 0 ${size} ${size}`, width: size, height: size, 'aria-hidden': 'true' }, track, arc, pointer);
  const readout = h('output', { class: 'knob-value' });
  const caption = h('span', { class: 'knob-label', text: label });
  const element = h('div', { class: `knob${small ? ' small' : ''}`, role: 'slider', tabindex: 0, 'aria-label': label,
    'aria-valuemin': def.min, 'aria-valuemax': def.max, 'aria-orientation': 'vertical' }, svg, readout, caption);

  let current = value;

  function draw() {
    const unit = toNormalized(def, current);
    const from = bipolar ? unitDegrees(zeroUnit) : START_DEGREES;
    const to = unitDegrees(unit);
    arc.setAttribute('d', Math.abs(to - from) < 0.5 ? '' : arcPath(centre, radius, Math.min(from, to), Math.max(from, to)));
    pointer.setAttribute('transform', `rotate(${to} ${centre} ${centre})`);
    readout.textContent = format(current);
    element.setAttribute('aria-valuenow', String(current));
    element.setAttribute('aria-valuetext', format(current));
  }

  /** The user moved the knob to `unit`: snap to the definition's step, redraw, tell the owner. */
  function move(unit) {
    const raw = fromNormalized(def, clamp(unit, 0, 1));
    const next = def.step ? clamp(Number((Math.round(raw / def.step) * def.step).toFixed(6)), def.min, def.max) : raw;
    if (next === current) return;
    current = next;
    draw();
    onChange(current);
  }

  let drag = null;
  element.addEventListener('pointerdown', (event) => {
    if (event.button !== 0) return;
    element.setPointerCapture(event.pointerId);
    drag = { y: event.clientY, unit: toNormalized(def, current) };
    element.focus();
    element.classList.add('dragging');
    event.preventDefault();
  });
  element.addEventListener('pointermove', (event) => {
    if (!drag) return;
    const factor = event.shiftKey ? FINE_FACTOR : 1;
    move(drag.unit + (drag.y - event.clientY) * DRAG_UNITS_PER_PIXEL * factor);
  });
  const endDrag = () => { drag = null; element.classList.remove('dragging'); };
  element.addEventListener('pointerup', endDrag);
  element.addEventListener('pointercancel', endDrag);
  element.addEventListener('wheel', (event) => {
    event.preventDefault();
    move(toNormalized(def, current) + (event.deltaY < 0 ? 1 : -1) * WHEEL_STEP * (event.shiftKey ? FINE_FACTOR : 1));
  }, { passive: false });
  element.addEventListener('dblclick', () => {
    current = NaN; // force the change even when the knob already sits at the default
    move(toNormalized(def, def.default));
  });
  element.addEventListener('keydown', (event) => {
    const unit = toNormalized(def, current);
    const coarse = event.shiftKey;
    const keys = {
      ArrowUp: () => nudgeUnit(unit, 1, coarse), ArrowRight: () => nudgeUnit(unit, 1, coarse),
      ArrowDown: () => nudgeUnit(unit, -1, coarse), ArrowLeft: () => nudgeUnit(unit, -1, coarse),
      PageUp: () => nudgeUnit(unit, 1, true), PageDown: () => nudgeUnit(unit, -1, true), Home: () => 0, End: () => 1,
    };
    if (!keys[event.key]) return;
    event.preventDefault();
    move(keys[event.key]());
  });

  draw();
  return {
    element,
    /** Shows `next` without calling `onChange`. */
    set(next) {
      if (next === current) return;
      current = next;
      draw();
    },
  };
}

/** Readout text for a definition: its unit and as many decimals as its step has. */
function defaultFormat(def) {
  const decimals = def.step && String(def.step).includes('.') ? String(def.step).split('.')[1].length : 0;
  return (value) => {
    const magnitude = Math.abs(value);
    const text = magnitude >= 1000 ? `${(value / 1000).toFixed(1)}k` : value.toFixed(magnitude >= 100 ? 0 : decimals);
    return def.unit ? `${text} ${def.unit}` : text;
  };
}
