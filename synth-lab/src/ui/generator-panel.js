// Generative controls: pick a kind, key and density, then send a seeded pattern to the sequencer or to Strudel.
// A field is only shown when the chosen generator reads that option (see generatorUsesOption).

import { h, panel, labelledSelect, labelledSlider } from './dom.js';
import { GENERATOR_KINDS, ARPEGGIO_DIRECTIONS, sanitizeGeneratorOptions, generatorUsesOption } from '../domain/generators.js';
import { ROOT_NOTES, SCALE_TYPES, CHORD_TYPES } from '../domain/theory.js';
import { randomSeed } from '../domain/rng.js';
import { SOURCE_IDS, SOURCE_ID_LIST, SOURCE_LABELS } from '../domain/source-ids.js';

const fromChoices = (choices) => choices.map(({ id, label }) => [id, label]);
const fromList = (list) => list.map((v) => [v, v]);

/**
 * @param {{
 *   options: import('../domain/generators.js').GeneratorOptions,
 *   onOptionsChange: (options: import('../domain/generators.js').GeneratorOptions) => void,
 *   onGenerateRequest: (request: {kind: string, target: import('../domain/source-ids.js').SourceId}) => void,
 * }} deps `options` is the initial form state; the form reports each user edit through `onOptionsChange`
 *   and the owner of the options uses its own copy when it handles `onGenerateRequest`
 */
export function createGeneratorPanel({ options: initial, onOptionsChange, onGenerateRequest }) {
  let options = sanitizeGeneratorOptions(initial);
  let kind = GENERATOR_KINDS[0];
  let target = SOURCE_IDS.SEQUENCER;
  const optionFields = new Map(); // option key -> field element

  const update = (patch) => {
    options = sanitizeGeneratorOptions({ ...options, ...patch });
    onOptionsChange(options);
  };

  /** Registers a form field for option `key` so it can be hidden when the generator does not use it. */
  const field = (key, element) => {
    optionFields.set(key, element);
    return element;
  };

  const updateVisibility = () => {
    for (const [key, element] of optionFields) element.classList.toggle('hidden', !generatorUsesOption(kind, key));
  };

  const seedInput = h('input', { type: 'number', min: 1, step: 1, value: options.seed, 'aria-label': 'Seed', onChange: () => update({ seed: Number(seedInput.value) }) });

  const kindRow = h('div', { class: 'row' },
    labelledSelect('Generator', fromList(GENERATOR_KINDS), kind, (v) => { kind = v; updateVisibility(); }),
    labelledSelect('Send to', SOURCE_ID_LIST.map((id) => [id, SOURCE_LABELS[id]]), target, (v) => { target = v; }),
    field('seed', h('label', { class: 'field' }, h('span', { text: 'Seed' }), seedInput)));

  const keyRow = h('div', { class: 'row' },
    field('root', labelledSelect('Root', fromList(ROOT_NOTES), options.root, (v) => update({ root: v }))),
    field('scaleType', labelledSelect('Scale', fromChoices(SCALE_TYPES), options.scaleType, (v) => update({ scaleType: v }))),
    field('lowOctave', labelledSelect('Low octave', fromList([1, 2, 3, 4, 5, 6]), options.lowOctave, (v) => update({ lowOctave: Number(v) }))),
    field('octaves', labelledSelect('Octaves', fromList([1, 2, 3]), options.octaves, (v) => update({ octaves: Number(v) }))));

  const arpRow = h('div', { class: 'row' },
    field('chordType', labelledSelect('Chord', fromChoices(CHORD_TYPES), options.chordType, (v) => update({ chordType: v }))),
    field('direction', labelledSelect('Direction', fromList(ARPEGGIO_DIRECTIONS), options.direction, (v) => update({ direction: v }))));

  const density = field('density', labelledSlider('Density', { min: 0, max: 1, step: 0.01, value: options.density },
    (v) => `${Math.round(v * 100)}%`, (v) => update({ density: v })));

  const generate = () => onGenerateRequest({ kind, target });
  const newSeedAndGenerate = () => {
    update({ seed: randomSeed() });
    seedInput.value = options.seed;
    generate();
  };

  const actions = h('div', { class: 'toolbar' },
    h('button', { type: 'button', class: 'primary', text: 'Generate', onClick: generate }),
    h('button', { type: 'button', text: '🎲 New seed', onClick: newSeedAndGenerate }));

  updateVisibility();
  return { element: panel('Generative', kindRow, keyRow, arpRow, density, actions) };
}
