// The Generate panel of an instrument: the generator mode and every generative control of Music Lab (pattern, seed, density,
// accent and slide chance, octave, link to the song, evolve, variation, humanize, ...). Every field is derived from its
// parameter definition, and which mode-specific fields show comes from the MODES registry (`options` of the chosen mode), so a
// new generator mode needs no change here. Nothing in the panel keeps state: `refresh()` reads it from the Track.

import { h } from './dom.js';
import { createSegmented, createSwitch, createSelect, createParamField } from './controls.js';
import { MODES, generatorDef } from '../domain/pattern-generation.js';
import { EVOLVE_PARAMS } from '../domain/evolve.js';
import { HUMANIZE_DEF, MIN_INTENSITY_DEF } from '../domain/instrument-state.js';
import { findDef, optionLabel } from '../domain/param-def.js';
import { ROOT_NOTES, SCALE_TYPES } from '../domain/theory.js';

const percent = (v) => `${Math.round(v * 100)}%`;

/** Every generator option that only some modes use, in registry order. */
const MODE_OPTION_KEYS = [...new Set(MODES.flatMap((mode) => mode.options))];

/**
 * @param {{track: import('../app/track.js').Track, isAdvanced: () => boolean}} deps  `isAdvanced`: are the advanced controls on?
 * @returns {{element: HTMLElement, refresh: () => void}}
 */
export function createGeneratePanel({ track, isAdvanced }) {
  const options = () => track.get('generatorOptions');
  const tune = (key) => (value) => track.tuneGenerator({ [key]: value });
  const generatorField = (key, extra = {}) => createParamField(generatorDef(key), { value: options()[key], onChange: tune(key), ...extra });

  const modeDef = generatorDef('mode');
  const mode = createSegmented({ label: modeDef.label, options: modeDef.options.map((o) => ({ id: o, label: optionLabel(modeDef, o) })),
    value: options().mode, onChange: tune('mode') });
  const modeFields = new Map(MODE_OPTION_KEYS.map((key) => [key, generatorField(key)]));

  const seedDef = generatorDef('seed');
  const seedInput = h('input', { type: 'number', class: 'seed', min: seedDef.min, max: seedDef.max, step: seedDef.step, 'aria-label': seedDef.label,
    onChange: () => { const seed = Number(seedInput.value); if (Number.isFinite(seed)) track.tuneGenerator({ seed }); else seedInput.value = String(options().seed); } });
  const dice = h('button', { type: 'button', class: 'icon-button dice', text: '⚄', 'aria-label': 'Roll a new seed', title: 'Roll a new seed and generate (G)',
    onClick: () => track.generate() });
  const seed = h('div', { class: 'field compact seed-field' }, h('span', { class: 'field-label', text: seedDef.label }), seedInput, dice);
  const generateButton = h('button', { type: 'button', class: 'btn primary', title: 'Generate a new pattern from a fresh seed (G)',
    onClick: () => track.generate() }, 'Generate', h('kbd', { text: 'G' }));
  const lock = createSwitch({ label: 'Lock', hint: 'Freeze the pattern: Generate, Evolve and variations leave it alone (L)', value: track.get('locked'),
    onChange: (locked) => track.setLocked(locked) });
  const density = generatorField('density');
  const accentChance = generatorField('accentProbability');
  const slideChance = generatorField('slideProbability');
  const octave = generatorField('octave');
  const minIntensity = createParamField(MIN_INTENSITY_DEF, { value: track.get('minIntensity'), format: (v) => (v === 0 ? 'always' : percent(v)),
    onChange: (v) => track.setMinIntensity(v) });
  const linked = createSwitch({ label: 'Link to song', hint: 'Follow the song’s key, scale and chord progression', value: track.get('linked'),
    onChange: (value) => track.relink(value) });
  const ownRoot = createSelect({ label: 'Root', compact: true, options: ROOT_NOTES.map((n) => ({ id: n, label: n })), value: track.get('key').root,
    onChange: (value) => track.setOwnKey({ root: value }) });
  const ownScale = createSelect({ label: 'Scale', compact: true, options: SCALE_TYPES, value: track.get('key').scaleType,
    onChange: (value) => track.setOwnKey({ scaleType: value }) });
  const evolve = createSwitch({ label: 'Evolve', hint: 'Mutate the pattern while it plays (E)', value: track.get('evolveSettings').enabled,
    onChange: (enabled) => track.setEvolveSettings({ enabled }) });

  // advanced
  const variation = generatorField('variation');
  const humanize = createParamField(HUMANIZE_DEF, { value: track.get('humanize'), onChange: (v) => track.setHumanize(v) });
  const evolveParam = (key) => findDef(EVOLVE_PARAMS, key);
  const everyBars = createParamField(evolveParam('everyBars'), { value: track.get('evolveSettings').everyBars, onChange: (v) => track.setEvolveSettings({ everyBars: v }) });
  const amount = createParamField(evolveParam('probability'), { value: track.get('evolveSettings').probability, onChange: (v) => track.setEvolveSettings({ probability: v }) });

  const ownKeyRow = h('div', { class: 'gen-wide own-key' }, ownRoot.element, ownScale.element);
  const advancedBlock = h('div', { class: 'gen-advanced' }, variation.element, humanize.element, everyBars.element, amount.element);

  const element = h('section', { class: 'card generate', 'aria-label': 'Generate' },
    h('header', { class: 'card-head' }, h('h3', { text: 'Generate' }), mode.element, h('span', { class: 'spacer' }), lock.element, generateButton),
    h('div', { class: 'gen-grid' },
      ...[...modeFields.values()].map((field) => field.element), seed,
      density.element, accentChance.element, slideChance.element,
      octave.element, minIntensity.element,
      h('div', { class: 'gen-wide link-row' }, linked.element, evolve.element),
      ownKeyRow, advancedBlock));

  function refresh() {
    const s = track.state;
    const o = s.generatorOptions;
    const usedByMode = MODES.find((m) => m.id === o.mode).options;
    mode.set(o.mode);
    for (const [key, field] of modeFields) {
      field.element.classList.toggle('hidden', !usedByMode.includes(key));
      field.set(o[key]);
    }
    if (document.activeElement !== seedInput) seedInput.value = String(o.seed);
    density.set(o.density);
    accentChance.set(o.accentProbability);
    slideChance.set(o.slideProbability);
    octave.set(o.octave);
    minIntensity.set(s.minIntensity);
    linked.set(s.linked);
    ownRoot.set(s.key.root);
    ownScale.set(s.key.scaleType);
    ownKeyRow.classList.toggle('hidden', s.linked);
    variation.set(o.variation);
    humanize.set(s.humanize);
    evolve.set(s.evolveSettings.enabled);
    everyBars.set(s.evolveSettings.everyBars);
    amount.set(s.evolveSettings.probability);
    advancedBlock.classList.toggle('hidden', !isAdvanced());
    lock.set(s.locked);
    generateButton.disabled = s.locked;
    dice.disabled = s.locked;
  }

  refresh();
  return { element, refresh };
}
