// Synth parameter panel, generated from the schema in domain/synth-params.js.

import { h, panel } from './dom.js';
import { PARAM_GROUPS, sanitizeParams, valueToPosition, positionToValue, defaultParams, randomizeParams } from '../domain/synth-params.js';
import { PRESET_NAMES, presetParams } from '../domain/presets.js';
import { createRng, randomSeed } from '../domain/rng.js';
import { downloadJson, pickJsonFile } from './file-io.js';

const SLIDER_RESOLUTION = 1000;
const CUSTOM = '__custom__';
const PATCH_FORMAT = 'synth-lab-patch';

const decimalsOf = (step) => (String(step).includes('.') ? String(step).split('.')[1].length : 0);

function formatValue(def, value) {
  const text = def.kind === 'range' ? Number(value).toFixed(decimalsOf(def.step)) : String(value);
  return def.unit ? `${text} ${def.unit}` : text;
}

/**
 * @param {{
 *   params: import('../domain/synth-params.js').SynthParams,
 *   presetName?: string,
 *   onParamsChange: (params: import('../domain/synth-params.js').SynthParams, presetName?: string) => void,
 *   onError?: (message: string) => void,
 * }} deps `onParamsChange` receives the complete patch and the preset it still equals (undefined once tweaked)
 */
export function createSynthPanel({ params, presetName, onParamsChange, onError = () => {} }) {
  let current = sanitizeParams(params);
  const controls = new Map(); // key -> (value) => void, updates the control without notifying

  const presetSelect = h('select', { 'aria-label': 'Preset', onChange: () => {
    if (presetSelect.value !== CUSTOM) applyPatch(presetParams(presetSelect.value), presetSelect.value);
  } },
  h('option', { value: CUSTOM, text: '— custom —' }),
  PRESET_NAMES.map((name) => h('option', { value: name, text: name })));
  presetSelect.value = PRESET_NAMES.includes(presetName) ? presetName : CUSTOM;

  const selectedPreset = () => (presetSelect.value === CUSTOM ? undefined : presetSelect.value);

  /** A whole new patch chosen by the user (preset, randomize, reset, load): refresh every control, then notify once. */
  function applyPatch(next, preset) {
    current = sanitizeParams(next);
    presetSelect.value = preset ?? CUSTOM;
    for (const [key, update] of controls) update(current[key]);
    onParamsChange({ ...current }, selectedPreset());
  }

  function changeOne(key, value) {
    current = { ...current, [key]: value };
    presetSelect.value = CUSTOM;
    onParamsChange({ ...current }, undefined);
  }

  function rangeControl(group, def) {
    const output = h('output', { text: formatValue(def, current[def.key]) });
    const input = h('input', {
      type: 'range', min: 0, max: SLIDER_RESOLUTION, step: 1,
      'aria-label': `${group.label} ${def.label}`,
      value: Math.round(valueToPosition(def, current[def.key]) * SLIDER_RESOLUTION),
    });
    const valueAt = () => positionToValue(def, Number(input.value) / SLIDER_RESOLUTION);
    input.addEventListener('input', () => {
      output.textContent = formatValue(def, valueAt());
      if (!def.applyOnRelease) changeOne(def.key, valueAt());
    });
    if (def.applyOnRelease) input.addEventListener('change', () => changeOne(def.key, valueAt()));
    input.addEventListener('dblclick', () => {
      controls.get(def.key)(def.default);
      changeOne(def.key, def.default);
    });
    controls.set(def.key, (value) => {
      input.value = Math.round(valueToPosition(def, value) * SLIDER_RESOLUTION);
      output.textContent = formatValue(def, value);
    });
    return h('label', { class: 'field' }, h('span', { text: def.label }), input, output);
  }

  function selectControl(group, def) {
    const select = h('select', { 'aria-label': `${group.label} ${def.label}`, onChange: () => changeOne(def.key, def.options[select.selectedIndex]) },
      def.options.map((option) => h('option', { value: option, text: String(option), selected: option === current[def.key] })));
    controls.set(def.key, (value) => { select.selectedIndex = def.options.indexOf(value); });
    return h('label', { class: 'field' }, h('span', { text: def.label }), select);
  }

  const groups = PARAM_GROUPS.map((group) => h('fieldset', { class: 'group', dataset: { group: group.id } },
    h('legend', { text: group.label }),
    group.params.map((def) => (def.kind === 'select' ? selectControl(group, def) : rangeControl(group, def)))));

  async function loadPatchFile() {
    try {
      const data = await pickJsonFile();
      if (data === null) return; // the user cancelled the dialog: not an error
      if (data?.format !== PATCH_FORMAT || typeof data.params !== 'object' || data.params === null) {
        throw new Error('That file is not a Synth Lab patch.');
      }
      applyPatch(data.params);
    } catch (error) {
      onError(error.message);
    }
  }

  const toolbar = h('div', { class: 'toolbar' },
    presetSelect,
    h('button', { type: 'button', text: 'Randomize', onClick: () => applyPatch(randomizeParams(createRng(randomSeed()))) }),
    h('button', { type: 'button', text: 'Reset', onClick: () => applyPatch(defaultParams()) }),
    h('button', { type: 'button', text: 'Save…', onClick: () => downloadJson('synth-patch.json', { format: PATCH_FORMAT, params: current }) }),
    h('button', { type: 'button', text: 'Load…', onClick: loadPatchFile }));

  return { element: panel('Synth', toolbar, h('div', { class: 'groups' }, groups)) };
}
