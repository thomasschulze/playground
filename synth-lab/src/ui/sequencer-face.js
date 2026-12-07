// The sequencer face of an instrument: bar tabs and a TB-303 style 16-step grid for the bar being viewed (per step: pitch
// up/down, gate, accent, slide), the chord progression as chips, and the compact Generate panel with every generative
// control of Music Lab. With the Strudel source selected the grid is replaced by the code editor.

import { h } from './dom.js';
import { createSegmented, createSwitch, createSelect, createSlider, createNumber } from './controls.js';
import { createStrudelEditor } from './strudel-editor.js';
import { createProgressionEditor } from './progression-editor.js';
import { SOURCE_KINDS } from '../domain/instrument-state.js';
import { generatorDef } from '../domain/pattern-generation.js';
import { EVOLVE_PARAMS } from '../domain/evolve.js';
import { HUMANIZE_DEF, MIN_INTENSITY_DEF } from '../domain/instrument-state.js';
import { findDef, optionLabel } from '../domain/param-def.js';
import { STEPS_PER_CYCLE } from '../domain/timing.js';
import { ROOT_NOTES, SCALE_TYPES, noteToMidi, chordLabel, shiftNote } from '../domain/theory.js';
import { SONG_VIEW } from '../app/views.js';

const percent = (v) => `${Math.round(v * 100)}%`;
const signed = (n) => (n > 0 ? `+${n}` : n < 0 ? `−${Math.abs(n)}` : '0');
/** A whole-number range this small is chosen from a list instead of typed. */
const MAX_LIST_CHOICES = 8;

/**
 * The control for one parameter definition, derived from it: a select for options and for a short whole-number range, a number
 * field for a long one, a slider for a continuous one. Its label, bounds and options all come from `def`.
 * @param {import('../domain/param-def.js').ParamDef} def
 * @param {{value: any, onChange: (value: any) => void, format?: (value: number) => string}} options
 * @returns {{element: HTMLElement, set: (value: any) => void}}
 */
function createParamField(def, { value, onChange, format = percent }) {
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
  return createSlider({ label: def.label, min: def.min, max: def.max, step: def.step, value, format, onChange });
}

/**
 * @param {{id: string, controller: import('../app/app-controller.js').AppController}} deps
 * @returns {{element: HTMLElement, refresh: () => void, setPlayhead: (position: {step: number, bar: number}|null) => void}}
 */
export function createSequencerFace({ id, controller }) {
  const track = controller.track(id);
  const { instrument } = track;
  const state = () => track.state;
  const pattern = () => instrument.store.view;
  const options = () => instrument.get('generatorOptions');
  let viewBar = 0;
  let following = true;
  let playing = null;

  // ---- generate panel: every field is derived from its parameter definition
  const tune = (key) => (value) => track.setGeneratorOptions({ [key]: value });
  const generatorField = (key, extra = {}) => createParamField(generatorDef(key), { value: options()[key], onChange: tune(key), ...extra });
  const modeDef = generatorDef('mode');
  const mode = createSegmented({ label: modeDef.label, options: modeDef.options.map((o) => ({ id: o, label: optionLabel(modeDef, o) })), value: options().mode, onChange: tune('mode') });
  const bassPattern = generatorField('bassPattern');
  const arpPattern = generatorField('arpPattern');
  const seedDef = generatorDef('seed');
  const seedInput = h('input', { type: 'number', class: 'seed', min: seedDef.min, max: seedDef.max, step: seedDef.step, 'aria-label': seedDef.label,
    onChange: () => { const seed = Number(seedInput.value); if (Number.isFinite(seed)) track.setGeneratorOptions({ seed }); else seedInput.value = String(options().seed); } });
  const dice = h('button', { type: 'button', class: 'icon-button dice', text: '⚄', 'aria-label': 'Roll a new seed', title: 'Roll a new seed and generate (G)',
    onClick: () => track.generate() });
  const seed = h('div', { class: 'field compact seed-field' }, h('span', { class: 'field-label', text: seedDef.label }), seedInput, dice);
  const generateButton = h('button', { type: 'button', class: 'btn primary', title: 'Generate a new pattern from a fresh seed (G)',
    onClick: () => track.generate() }, 'Generate', h('kbd', { text: 'G' }));
  const lock = createSwitch({ label: 'Lock', hint: 'Freeze the pattern: Generate, Evolve and variations leave it alone (L)', value: instrument.get('locked'),
    onChange: (locked) => instrument.setLocked(locked) });
  const density = generatorField('density');
  const accentChance = generatorField('accentProbability');
  const slideChance = generatorField('slideProbability');
  const octave = generatorField('octave');
  const minIntensity = createParamField(MIN_INTENSITY_DEF, { value: instrument.get('minIntensity'), format: (v) => (v === 0 ? 'always' : percent(v)),
    onChange: (v) => instrument.setMinIntensity(v) });
  const linked = createSwitch({ label: 'Link to song', hint: 'Follow the song’s key, scale and chord progression', value: instrument.get('linked'),
    onChange: (value) => track.setLinked(value) });
  const ownRoot = createSelect({ label: 'Root', compact: true, options: ROOT_NOTES.map((n) => ({ id: n, label: n })), value: instrument.get('key').root,
    onChange: (value) => track.setOwnKey({ root: value }) });
  const ownScale = createSelect({ label: 'Scale', compact: true, options: SCALE_TYPES, value: instrument.get('key').scaleType,
    onChange: (value) => track.setOwnKey({ scaleType: value }) });
  const evolve = createSwitch({ label: 'Evolve', hint: 'Mutate the pattern while it plays (E)', value: instrument.get('evolveSettings').enabled,
    onChange: (enabled) => instrument.setEvolveSettings({ enabled }) });

  // advanced
  const variation = generatorField('variation');
  const humanize = createParamField(HUMANIZE_DEF, { value: instrument.get('humanize'), onChange: (v) => instrument.setHumanize(v) });
  const low = generatorField('phraseLowDegree');
  const high = generatorField('phraseHighDegree');
  const evolveParam = (key) => findDef(EVOLVE_PARAMS, key);
  const everyBars = createParamField(evolveParam('everyBars'), { value: instrument.get('evolveSettings').everyBars, onChange: (v) => instrument.setEvolveSettings({ everyBars: v }) });
  const amount = createParamField(evolveParam('probability'), { value: instrument.get('evolveSettings').probability, onChange: (v) => instrument.setEvolveSettings({ probability: v }) });
  const sourceKinds = SOURCE_KINDS;
  const source = createSegmented({ label: 'Pattern source', value: instrument.get('source'), options: sourceKinds,
    onChange: (value) => instrument.setSource(value) });
  const sourceRow = h('div', { class: 'gen-wide source-row' }, h('span', { class: 'field-label', text: 'Pattern source' }), source.element,
    h('span', { class: 'hint', text: 'Let Strudel code play this instrument' }));

  const ownKeyRow = h('div', { class: 'gen-wide own-key' }, ownRoot.element, ownScale.element);
  const advancedBlock = h('div', { class: 'gen-advanced' }, variation.element, humanize.element, low.element, high.element, everyBars.element, amount.element);

  const generatePanel = h('section', { class: 'card generate', 'aria-label': 'Generate' },
    h('header', { class: 'card-head' }, h('h3', { text: 'Generate' }), mode.element, h('span', { class: 'spacer' }), lock.element, generateButton),
    h('div', { class: 'gen-grid' },
      bassPattern.element, arpPattern.element, seed,
      density.element, accentChance.element, slideChance.element,
      octave.element, minIntensity.element,
      h('div', { class: 'gen-wide link-row' }, linked.element, evolve.element),
      ownKeyRow, advancedBlock));

  // ---- progression
  const progressionEditor = createProgressionEditor({ label: `${track.name} chord progression`, onChange: (progression) => track.setOwnProgression(progression) });
  const progressionNote = h('span', { class: 'hint' });
  const editInSong = h('button', { type: 'button', class: 'btn ghost small', text: 'Edit in Song', onClick: () => controller.selectView(SONG_VIEW) });
  const progressionCard = h('section', { class: 'card progression-card', 'aria-label': 'Chord progression' },
    h('header', { class: 'card-head' }, h('h3', { text: 'Chords' }), progressionNote, h('span', { class: 'spacer' }), editInSong),
    progressionEditor.element);

  // ---- bar tabs and the step grid
  const tabs = h('div', { class: 'bar-tabs', role: 'tablist', 'aria-label': 'Bars' });
  const follow = createSwitch({ label: 'Follow', hint: 'Show the bar that is playing', value: following,
    onChange: (value) => { following = value; if (value && playing) showBar(playing.bar % pattern().bars); } });
  const columns = Array.from({ length: STEPS_PER_CYCLE }, (_, index) => createStepColumn(index));
  const grid = h('div', { class: 'steps', role: 'group', 'aria-label': 'Steps' }, columns.map((c) => c.element));
  const clear = h('button', { type: 'button', class: 'btn ghost', text: 'Clear', onClick: () => track.clearPattern() });
  const stepsCard = h('section', { class: 'card steps-card', 'aria-label': 'Step sequencer' },
    h('div', { class: 'card-row tabs-row' }, tabs, h('span', { class: 'spacer' }), follow.element, clear), grid,
    h('div', { class: 'card-row foot' }, h('span', { class: 'hint', text: 'Click a note to hear it · ▲▼ change pitch within the key · A bar you edit (●) keeps your steps until you press Generate' })));

  function globalIndex(column) { return viewBar * STEPS_PER_CYCLE + column; }

  function createStepColumn(index) {
    const edit = (patch, audition) => {
      track.editStep(globalIndex(index), patch);
      if (audition) controller.auditionNote(id, patch.note ?? pattern().step(globalIndex(index)).note);
    };
    const current = () => pattern().step(globalIndex(index));
    const shift = (direction) => edit({ note: shiftNote(track.rowNotes(), current().note, direction) }, true);
    const num = h('span', { class: `num${index % 4 === 0 ? ' beat' : ''}`, text: String(index + 1) });
    const up = h('button', { type: 'button', class: 'nudge', 'aria-label': `Step ${index + 1} pitch up`, text: '▲', onClick: () => shift(1) });
    const noteButton = h('button', { type: 'button', class: 'note', onClick: () => controller.auditionNote(id, current().note) });
    const down = h('button', { type: 'button', class: 'nudge', 'aria-label': `Step ${index + 1} pitch down`, text: '▼', onClick: () => shift(-1) });
    const gate = h('button', { type: 'button', class: 'gate', 'aria-label': `Step ${index + 1} gate`,
      onClick: () => { const step = current(); edit({ on: !step.on }, !step.on); } });
    const accent = h('button', { type: 'button', class: 'flag acc', text: 'ACC', 'aria-label': `Step ${index + 1} accent`, onClick: () => edit({ accent: !current().accent }, false) });
    const slide = h('button', { type: 'button', class: 'flag sld', text: 'SLD', 'aria-label': `Step ${index + 1} slide`, onClick: () => edit({ slide: !current().slide }, false) });
    const element = h('div', { class: 'step', role: 'group', 'aria-label': `Step ${index + 1}` }, num, h('div', { class: 'pitch' }, up, noteButton, down), gate, accent, slide);
    return {
      element,
      draw(step, held, pool) {
        const poolIndex = pool.findIndex((n) => noteToMidi(n) >= noteToMidi(step.note));
        const position = pool.length > 1 ? Math.max(0, poolIndex) / (pool.length - 1) : 0.5;
        element.classList.toggle('on', step.on);
        element.classList.toggle('held', held);
        element.style.setProperty('--pitch', String(Math.round(position * 100) / 100));
        noteButton.textContent = step.note;
        noteButton.setAttribute('aria-label', `Step ${index + 1} note ${step.note}, click to hear`);
        gate.setAttribute('aria-pressed', String(step.on));
        accent.setAttribute('aria-pressed', String(step.accent));
        slide.setAttribute('aria-pressed', String(step.slide));
      },
    };
  }

  function showBar(bar) {
    if (bar === viewBar) return;
    viewBar = bar;
    drawBars();
    drawSteps();
  }

  function drawBars() {
    const { key, progression } = track.context();
    const edited = instrument.store.edited;
    viewBar = Math.min(viewBar, pattern().bars - 1);
    tabs.replaceChildren(...progression.map((degree, bar) => h('button', {
      type: 'button', role: 'tab', class: 'bar-tab', 'aria-selected': String(bar === viewBar), dataset: { bar: String(bar) },
      title: edited[bar] ? `Bar ${bar + 1}: edited by hand — Generate replaces it` : `Bar ${bar + 1}`,
      onClick: () => { following = false; follow.set(false); showBar(bar); },
    }, `Bar ${bar + 1}`, h('span', { class: 'tab-chord', text: chordLabel(key.scaleType, degree) }),
    h('i', { class: `edited-dot${edited[bar] ? ' on' : ''}`, 'aria-hidden': 'true' }))));
    markPlayingTab();
  }

  function markPlayingTab() {
    const playingBar = playing ? playing.bar % pattern().bars : null;
    [...tabs.children].forEach((tab, bar) => tab.classList.toggle('now', bar === playingBar));
  }

  function drawSteps() {
    const view = pattern();
    const pool = track.rowNotes();
    const heldFlags = new Array(view.length).fill(false);
    for (let i = 0; i < view.length; i++) {
      const held = view.heldSteps(i);
      for (let k = 1; k < held && i + k < view.length; k++) heldFlags[i + k] = true;
    }
    columns.forEach((column, index) => column.draw(view.step(globalIndex(index)), heldFlags[globalIndex(index)], pool));
    grid.dataset.bar = String(viewBar);
  }

  // ---- strudel
  const strudel = createStrudelEditor({ id, controller });
  const strudelCard = h('section', { class: 'card', 'aria-label': 'Strudel pattern' }, strudel.element);

  const element = h('div', { class: 'face sequencer-face' }, stepsCard, progressionCard, generatePanel, sourceRow, strudelCard);
  let playheadColumn = null;

  function setPlayhead(position) {
    playing = position;
    if (playheadColumn !== null) columns[playheadColumn].element.classList.remove('playhead');
    playheadColumn = null;
    if (position) {
      const bar = position.bar % pattern().bars;
      if (following) showBar(bar);
      if (bar === viewBar) {
        playheadColumn = position.step;
        columns[playheadColumn].element.classList.add('playhead');
      }
      progressionEditor.setPlaying(bar);
    } else {
      progressionEditor.setPlaying(null);
    }
    markPlayingTab();
  }

  function refresh() {
    const s = state();
    const { key, progression } = track.context();
    const o = s.generatorOptions;
    const advancedOn = controller.ui.advanced(id);
    mode.set(o.mode);
    bassPattern.element.classList.toggle('hidden', o.mode !== 'bass');
    arpPattern.element.classList.toggle('hidden', o.mode !== 'arpeggio');
    bassPattern.set(o.bassPattern);
    arpPattern.set(o.arpPattern);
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
    low.set(o.phraseLowDegree);
    high.set(o.phraseHighDegree);
    low.element.classList.toggle('hidden', o.mode !== 'phrase');
    high.element.classList.toggle('hidden', o.mode !== 'phrase');
    evolve.set(s.evolveSettings.enabled);
    everyBars.set(s.evolveSettings.everyBars);
    amount.set(s.evolveSettings.probability);
    advancedBlock.classList.toggle('hidden', !advancedOn);
    lock.set(s.locked);
    generateButton.disabled = s.locked;
    dice.disabled = s.locked;
    element.classList.toggle('locked', s.locked);
    source.set(s.source);
    sourceRow.classList.toggle('hidden', !advancedOn && s.source === 'steps');
    const showStrudel = s.source === 'strudel';
    stepsCard.classList.toggle('hidden', showStrudel);
    progressionCard.classList.toggle('hidden', showStrudel);
    generatePanel.classList.toggle('hidden', showStrudel);
    strudelCard.classList.toggle('hidden', !showStrudel);
    progressionEditor.set(progression, key.scaleType, { readOnly: s.linked });
    progressionNote.textContent = s.linked ? 'Following the song' : 'This instrument’s own progression';
    editInSong.classList.toggle('hidden', !s.linked);
    drawBars();
    drawSteps();
    strudel.refresh();
  }

  refresh();
  return { element, refresh, setPlayhead };
}
