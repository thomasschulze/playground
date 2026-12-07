// The synth face of an instrument: the eight classic 303 controls, the advanced controls when switched on, and the effects.

import { h } from './dom.js';
import { createKnob } from './knob.js';
import { createSegmented, createSelect } from './controls.js';
import { createFxSection } from './fx-section.js';
import { downloadJson, pickJsonFile } from './file-io.js';
import { BASIC_SYNTH_PARAMS, ADVANCED_SYNTH_PARAMS } from '../domain/synth-params.js';
import { optionLabel } from '../domain/param-def.js';

/**
 * @param {{id: import('../domain/instrument-definitions.js').InstrumentId, controller: import('../app/app-controller.js').AppController}} deps
 * @returns {{element: HTMLElement, refresh: () => void}}
 */
export function createSynthFace({ id, controller }) {
  const track = controller.track(id);
  const initial = track.get('params');
  /** key -> {element, set} */
  const controls = new Map();

  function build(def) {
    const set = (value) => track.setParams({ [def.key]: value });
    let control;
    if (def.kind === 'range') {
      control = createKnob({ def, value: initial[def.key], onChange: set });
    } else if (def.segmented) {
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
    downloadJson(`${track.name.toLowerCase()}-patch.json`, track.exportPatch());
  }

  async function loadPatch() {
    try {
      const data = await pickJsonFile();
      if (data !== null) controller.loadPatch(id, data); // null: cancelled, not an error
    } catch (error) {
      controller.reportError(error); // the file could not be read as JSON
    }
  }

  const element = h('div', { class: 'face synth-face' }, basic, advanced, fx.element);

  function refresh() {
    const params = track.get('params');
    for (const [key, control] of controls) control.set(params[key]);
    advanced.classList.toggle('hidden', !controller.ui.advanced(id));
    fx.refresh();
  }

  refresh();
  return { element, refresh };
}
