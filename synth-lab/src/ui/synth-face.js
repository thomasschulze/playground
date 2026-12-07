// The synth face of an instrument: the eight classic 303 controls, the advanced controls when switched on, and the effects.

import { h } from './dom.js';
import { createKnob } from './knob.js';
import { createSegmented, createSelect } from './controls.js';
import { createFxSection } from './fx-section.js';
import { downloadJson, pickJsonFile } from './file-io.js';
import { BASIC_SYNTH_PARAMS, ADVANCED_SYNTH_PARAMS, sanitizeSynthParams } from '../domain/synth-params.js';
import { sanitizeFxParams } from '../domain/fx-params.js';

const PATCH_FORMAT = 'synth-lab-patch';
const WAVEFORM_LABELS = { sawtooth: 'Saw', square: 'Square' };

/** Label of a select option: waveforms get names, numbers get their unit. */
const optionLabel = (def, option) => (def.key === 'waveform' ? WAVEFORM_LABELS[option] : def.unit ? `${option} ${def.unit}` : String(option));

/**
 * @param {{id: string, controller: import('../app/app-controller.js').AppController, onError: (message: string) => void}} deps
 * @returns {{element: HTMLElement, refresh: () => void}}
 */
export function createSynthFace({ id, controller, onError }) {
  const params = () => controller.instrument(id).params;
  const initial = params();
  /** key -> {element, set} */
  const controls = new Map();

  function build(def) {
    const set = (value) => controller.setParams(id, { [def.key]: value });
    let control;
    if (def.kind === 'range') {
      control = createKnob({ def, value: initial[def.key], onChange: set });
    } else if (def.key === 'waveform') {
      control = createSegmented({ label: def.label, value: initial[def.key], options: def.options.map((o) => ({ id: o, label: optionLabel(def, o) })),
        onChange: set });
      control.element = h('div', { class: 'wave' }, h('span', { class: 'field-label', text: def.label }), control.element);
    } else {
      const select = createSelect({ label: def.label, value: String(initial[def.key]), options: def.options.map((o) => ({ id: String(o), label: optionLabel(def, o) })),
        onChange: (value) => set(typeof def.options[0] === 'number' ? Number(value) : value) });
      control = { element: select.element, set: (value) => select.set(String(value)) };
    }
    controls.set(def.key, control);
    return control.element;
  }

  const basic = h('section', { class: 'card basic', 'aria-label': 'Voice' },
    h('header', { class: 'card-head' }, h('h3', { text: 'Voice' }), h('span', { class: 'spacer' }),
      h('button', { type: 'button', class: 'btn ghost', text: 'Save patch', onClick: savePatch }),
      h('button', { type: 'button', class: 'btn ghost', text: 'Load patch', onClick: loadPatch })),
    h('div', { class: 'knob-row main-knobs' }, BASIC_SYNTH_PARAMS.map(build)));
  const advanced = h('section', { class: 'card advanced', 'aria-label': 'Advanced voice' },
    h('header', { class: 'card-head' }, h('h3', { text: 'Advanced' })),
    h('div', { class: 'knob-row' }, ADVANCED_SYNTH_PARAMS.map(build)));
  const fx = createFxSection({ id, controller });

  function savePatch() {
    const { params: p, fx: f, name } = controller.instrument(id);
    downloadJson(`${name.toLowerCase()}-patch.json`, { format: PATCH_FORMAT, params: p, fx: f });
  }

  async function loadPatch() {
    try {
      const data = await pickJsonFile();
      if (data === null) return; // cancelled: not an error
      if (data?.format !== PATCH_FORMAT || typeof data.params !== 'object' || data.params === null) throw new Error('That file is not a Synth Lab patch.');
      controller.setParams(id, sanitizeSynthParams(data.params));
      if (data.fx && typeof data.fx === 'object') controller.setFx(id, sanitizeFxParams(data.fx));
    } catch (error) {
      onError(error.message);
    }
  }

  const element = h('div', { class: 'face synth-face' }, basic, advanced, fx.element);

  function refresh() {
    const state = controller.instrument(id);
    for (const [key, control] of controls) control.set(state.params[key]);
    advanced.classList.toggle('hidden', !state.advanced);
    fx.refresh();
  }

  refresh();
  return { element, refresh };
}
