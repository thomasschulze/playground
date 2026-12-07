// The sequencer face of an instrument: bar tabs and a TB-303 style 16-step grid for the bar being viewed (per step: pitch
// up/down, gate, accent, slide), the chord progression as chips, and the compact Generate panel with every generative
// control of Music Lab. With the Strudel source selected the grid is replaced by the code editor.

import { h } from './dom.js';
import { createSegmented, createSwitch, createSelect, createSlider, createNumber } from './controls.js';
import { createStrudelEditor } from './strudel-editor.js';
import { createProgressionEditor } from './progression-editor.js';
import { EVOLVE_EVERY_BARS_CHOICES } from '../domain/instrument-defaults.js';
import { GENERATOR_MODES, VARIATIONS, MIN_OCTAVE, MAX_OCTAVE } from '../domain/pattern-generation.js';
import { BASS_PATTERN_IDS, ARP_PATTERN_IDS, PATTERN_LABELS } from '../domain/music-generators.js';
import { STEPS_PER_CYCLE } from '../domain/timing.js';
import { ROOT_NOTES, SCALE_TYPES, noteToMidi, chordLabel } from '../domain/theory.js';
import { shiftNote } from '../domain/evolve.js';
import { SONG_VIEW } from '../app/session-store.js';

const percent = (v) => `${Math.round(v * 100)}%`;
const choices = (values, format = String) => values.map((v) => ({ id: String(v), label: format(v) }));
const signed = (n) => (n > 0 ? `+${n}` : n < 0 ? `−${Math.abs(n)}` : '0');
const OCTAVES = Array.from({ length: MAX_OCTAVE - MIN_OCTAVE + 1 }, (_, i) => MIN_OCTAVE + i);
const patternChoices = (ids) => ids.map((id) => ({ id, label: PATTERN_LABELS[id] }));

/**
 * @param {{id: string, controller: import('../app/app-controller.js').AppController}} deps
 * @returns {{element: HTMLElement, refresh: () => void, setPlayhead: (position: {step: number, bar: number}|null) => void}}
 */
export function createSequencerFace({ id, controller }) {
  const state = () => controller.instrument(id);
  const initial = state();
  let viewBar = 0;
  let following = true;
  let playing = null;

  // ---- generate panel
  const mode = createSegmented({ label: 'Generator mode', options: GENERATOR_MODES, value: initial.generator.mode,
    onChange: (value) => controller.tuneGenerator(id, { mode: value }) });
  const bassPattern = createSelect({ label: 'Pattern', compact: true, options: patternChoices(BASS_PATTERN_IDS), value: initial.generator.bassPattern,
    onChange: (value) => controller.tuneGenerator(id, { bassPattern: value }) });
  const arpPattern = createSelect({ label: 'Pattern', compact: true, options: patternChoices(ARP_PATTERN_IDS), value: initial.generator.arpPattern,
    onChange: (value) => controller.tuneGenerator(id, { arpPattern: value }) });
  const seedInput = h('input', { type: 'number', class: 'seed', min: 1, step: 1, 'aria-label': 'Seed',
    onChange: () => controller.tuneGenerator(id, { seed: Number(seedInput.value) }) });
  const dice = h('button', { type: 'button', class: 'icon-button dice', text: '⚄', 'aria-label': 'Roll a new seed', title: 'Roll a new seed and generate (G)',
    onClick: () => controller.generate(id) });
  const seed = h('div', { class: 'field compact seed-field' }, h('span', { class: 'field-label', text: 'Seed' }), seedInput, dice);
  const generateButton = h('button', { type: 'button', class: 'btn primary', title: 'Generate a new pattern from a fresh seed (G)',
    onClick: () => controller.generate(id) }, 'Generate', h('kbd', { text: 'G' }));
  const lock = createSwitch({ label: 'Lock', hint: 'Freeze the pattern: Generate, Evolve and variations leave it alone (L)', value: initial.locked,
    onChange: (locked) => controller.setLocked(id, locked) });
  const density = createSlider({ label: 'Density', min: 0, max: 1, step: 0.01, value: initial.generator.density, format: percent,
    onChange: (v) => controller.tuneGenerator(id, { density: v }) });
  const accentChance = createSlider({ label: 'Accents', min: 0, max: 1, step: 0.01, value: initial.generator.accentProbability, format: percent,
    onChange: (v) => controller.tuneGenerator(id, { accentProbability: v }) });
  const slideChance = createSlider({ label: 'Slides', min: 0, max: 1, step: 0.01, value: initial.generator.slideProbability, format: percent,
    onChange: (v) => controller.tuneGenerator(id, { slideProbability: v }) });
  const octave = createSelect({ label: 'Octave', compact: true, options: choices(OCTAVES, signed), value: String(initial.generator.octave),
    onChange: (v) => controller.tuneGenerator(id, { octave: Number(v) }) });
  const minIntensity = createSlider({ label: 'From intensity', min: 0, max: 1, step: 0.05, value: initial.minIntensity, format: (v) => (v === 0 ? 'always' : percent(v)),
    onChange: (v) => controller.setMinIntensity(id, v) });
  const linked = createSwitch({ label: 'Link to song', hint: 'Follow the song’s key, scale and chord progression', value: initial.linked,
    onChange: (value) => controller.setLinked(id, value) });
  const ownRoot = createSelect({ label: 'Root', compact: true, options: ROOT_NOTES.map((n) => ({ id: n, label: n })), value: initial.key.root,
    onChange: (value) => controller.setOwnKey(id, { root: value }) });
  const ownScale = createSelect({ label: 'Scale', compact: true, options: SCALE_TYPES, value: initial.key.scaleType,
    onChange: (value) => controller.setOwnKey(id, { scaleType: value }) });
  const evolve = createSwitch({ label: 'Evolve', hint: 'Mutate the pattern while it plays (E)', value: initial.evolve.enabled,
    onChange: (enabled) => controller.setEvolve(id, { enabled }) });

  // advanced
  const variation = createSelect({ label: 'Variation', compact: true, options: VARIATIONS, value: initial.generator.variation,
    onChange: (value) => controller.tuneGenerator(id, { variation: value }) });
  const humanize = createSlider({ label: 'Humanize', min: 0, max: 1, step: 0.01, value: initial.generator.humanize, format: percent,
    onChange: (v) => controller.tuneGenerator(id, { humanize: v }) });
  const low = createNumber({ label: 'Low degree', min: -7, max: 21, value: initial.generator.low, hint: 'Lowest scale degree of a phrase',
    onChange: (v) => controller.tuneGenerator(id, { low: v }) });
  const high = createNumber({ label: 'High degree', min: -7, max: 21, value: initial.generator.high, hint: 'Highest scale degree of a phrase',
    onChange: (v) => controller.tuneGenerator(id, { high: v }) });
  const everyBars = createSelect({ label: 'Evolve every', compact: true, options: choices(EVOLVE_EVERY_BARS_CHOICES, (n) => (n === 1 ? '1 bar' : `${n} bars`)),
    value: String(initial.evolve.everyBars), onChange: (v) => controller.setEvolve(id, { everyBars: Number(v) }) });
  const amount = createSlider({ label: 'Evolve amount', min: 0, max: 1, step: 0.01, value: initial.evolve.probability, format: percent,
    onChange: (v) => controller.setEvolve(id, { probability: v }) });
  const source = createSegmented({ label: 'Pattern source', value: initial.source,
    options: [{ id: 'steps', label: 'Steps' }, { id: 'strudel', label: 'Strudel' }],
    onChange: (value) => controller.setSource(id, value) });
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
  const progressionEditor = createProgressionEditor({ label: `${initial.name} chord progression`, onChange: (progression) => controller.setOwnProgression(id, progression) });
  const progressionNote = h('span', { class: 'hint' });
  const editInSong = h('button', { type: 'button', class: 'btn ghost small', text: 'Edit in Song', onClick: () => controller.selectView(SONG_VIEW) });
  const progressionCard = h('section', { class: 'card progression-card', 'aria-label': 'Chord progression' },
    h('header', { class: 'card-head' }, h('h3', { text: 'Chords' }), progressionNote, h('span', { class: 'spacer' }), editInSong),
    progressionEditor.element);

  // ---- bar tabs and the step grid
  const tabs = h('div', { class: 'bar-tabs', role: 'tablist', 'aria-label': 'Bars' });
  const follow = createSwitch({ label: 'Follow', hint: 'Show the bar that is playing', value: following,
    onChange: (value) => { following = value; if (value && playing) showBar(playing.bar % state().pattern.bars); } });
  const columns = Array.from({ length: STEPS_PER_CYCLE }, (_, index) => createStepColumn(index));
  const grid = h('div', { class: 'steps', role: 'group', 'aria-label': 'Steps' }, columns.map((c) => c.element));
  const clear = h('button', { type: 'button', class: 'btn ghost', text: 'Clear', onClick: () => controller.clearPattern(id) });
  const stepsCard = h('section', { class: 'card steps-card', 'aria-label': 'Step sequencer' },
    h('div', { class: 'card-row tabs-row' }, tabs, h('span', { class: 'spacer' }), follow.element, clear), grid,
    h('div', { class: 'card-row foot' }, h('span', { class: 'hint', text: 'Click a note to hear it · ▲▼ change pitch within the key · A bar you edit (●) keeps your steps until you press Generate' })));

  function globalIndex(column) { return viewBar * STEPS_PER_CYCLE + column; }

  function createStepColumn(index) {
    const edit = (patch, audition) => {
      controller.editStep(id, globalIndex(index), patch);
      if (audition) controller.auditionNote(id, patch.note ?? controller.instrument(id).pattern.step(globalIndex(index)).note);
    };
    const current = () => controller.instrument(id).pattern.step(globalIndex(index));
    const shift = (direction) => edit({ note: shiftNote(controller.rowNotes(id), current().note, direction) }, true);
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
    const s = state();
    const { key, progression } = controller.context(id);
    viewBar = Math.min(viewBar, s.pattern.bars - 1);
    tabs.replaceChildren(...progression.map((degree, bar) => h('button', {
      type: 'button', role: 'tab', class: 'bar-tab', 'aria-selected': String(bar === viewBar), dataset: { bar: String(bar) },
      title: s.edited[bar] ? `Bar ${bar + 1}: edited by hand — Generate replaces it` : `Bar ${bar + 1}`,
      onClick: () => { following = false; follow.set(false); showBar(bar); },
    }, `Bar ${bar + 1}`, h('span', { class: 'tab-chord', text: chordLabel(key.scaleType, degree) }),
    h('i', { class: `edited-dot${s.edited[bar] ? ' on' : ''}`, 'aria-hidden': 'true' }))));
    markPlayingTab();
  }

  function markPlayingTab() {
    const playingBar = playing ? playing.bar % state().pattern.bars : null;
    [...tabs.children].forEach((tab, bar) => tab.classList.toggle('now', bar === playingBar));
  }

  function drawSteps() {
    const s = state();
    const pool = controller.rowNotes(id);
    const heldFlags = new Array(s.pattern.length).fill(false);
    for (let i = 0; i < s.pattern.length; i++) {
      const held = s.pattern.heldSteps(i);
      for (let k = 1; k < held && i + k < s.pattern.length; k++) heldFlags[i + k] = true;
    }
    columns.forEach((column, index) => column.draw(s.pattern.step(globalIndex(index)), heldFlags[globalIndex(index)], pool));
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
      const bars = state().pattern.bars;
      const bar = position.bar % bars;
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
    const { key, progression } = controller.context(id);
    mode.set(s.generator.mode);
    bassPattern.element.classList.toggle('hidden', s.generator.mode !== 'pattern');
    arpPattern.element.classList.toggle('hidden', s.generator.mode !== 'arpeggio');
    bassPattern.set(s.generator.bassPattern);
    arpPattern.set(s.generator.arpPattern);
    if (document.activeElement !== seedInput) seedInput.value = String(s.generator.seed);
    density.set(s.generator.density);
    accentChance.set(s.generator.accentProbability);
    slideChance.set(s.generator.slideProbability);
    octave.set(String(s.generator.octave));
    minIntensity.set(s.minIntensity);
    linked.set(s.linked);
    ownRoot.set(s.key.root);
    ownScale.set(s.key.scaleType);
    ownKeyRow.classList.toggle('hidden', s.linked);
    variation.set(s.generator.variation);
    humanize.set(s.generator.humanize);
    low.set(s.generator.low);
    high.set(s.generator.high);
    low.element.classList.toggle('hidden', s.generator.mode !== 'phrase');
    high.element.classList.toggle('hidden', s.generator.mode !== 'phrase');
    evolve.set(s.evolve.enabled);
    everyBars.set(String(s.evolve.everyBars));
    amount.set(s.evolve.probability);
    advancedBlock.classList.toggle('hidden', !s.advanced);
    lock.set(s.locked);
    generateButton.disabled = s.locked;
    dice.disabled = s.locked;
    element.classList.toggle('locked', s.locked);
    source.set(s.source);
    sourceRow.classList.toggle('hidden', !s.advanced && s.source === 'steps');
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
