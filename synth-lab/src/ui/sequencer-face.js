// The sequencer face of an instrument. It composes the step grid, the chord progression card, the Generate panel and the
// "Pattern source" switch; with the Strudel source selected the grid, the chords and the panel are replaced by the code editor.

import { h } from './dom.js';
import { createSegmented } from './controls.js';
import { createStrudelEditor } from './strudel-editor.js';
import { createProgressionEditor } from './progression-editor.js';
import { createGeneratePanel } from './generate-panel.js';
import { createStepGrid } from './step-grid.js';
import { SOURCE_KINDS, STEPS_SOURCE, STRUDEL_SOURCE } from '../domain/instrument-state.js';
import { SONG_VIEW } from '../app/views.js';

/**
 * @param {{id: import('../domain/instrument-definitions.js').InstrumentId, controller: import('../app/app-controller.js').AppController}} deps
 * @returns {{element: HTMLElement, refresh: () => void, setPlayhead: (playhead: {step: number, bar: number}|null) => void}}
 */
export function createSequencerFace({ id, controller }) {
  const track = controller.track(id);
  const { ui } = controller;

  const stepGrid = createStepGrid({ track, controller });
  const generate = createGeneratePanel({ track, isAdvanced: () => ui.advanced(id) });
  const strudel = createStrudelEditor({ id, controller });
  const strudelCard = h('section', { class: 'card', 'aria-label': 'Strudel pattern' }, strudel.element);

  const progressionEditor = createProgressionEditor({ label: `${track.name} chord progression`, onChange: (progression) => track.setOwnProgression(progression) });
  const progressionNote = h('span', { class: 'hint' });
  const editInSong = h('button', { type: 'button', class: 'btn ghost small', text: 'Edit in Song', onClick: () => ui.setView(SONG_VIEW) });
  const progressionCard = h('section', { class: 'card progression-card', 'aria-label': 'Chord progression' },
    h('header', { class: 'card-head' }, h('h3', { text: 'Chords' }), progressionNote, h('span', { class: 'spacer' }), editInSong),
    progressionEditor.element);

  const source = createSegmented({ label: 'Pattern source', value: track.get('source'), options: SOURCE_KINDS, onChange: (value) => track.setSource(value) });
  const sourceRow = h('div', { class: 'gen-wide source-row' }, h('span', { class: 'field-label', text: 'Pattern source' }), source.element,
    h('span', { class: 'hint', text: 'Let Strudel code play this instrument' }));

  const element = h('div', { class: 'face sequencer-face' }, stepGrid.element, progressionCard, generate.element, sourceRow, strudelCard);

  function refresh() {
    const s = track.state;
    const { key, progression } = track.context();
    element.classList.toggle('locked', s.locked);
    source.set(s.source);
    sourceRow.classList.toggle('hidden', !ui.advanced(id) && s.source === STEPS_SOURCE);
    const showStrudel = s.source === STRUDEL_SOURCE;
    stepGrid.element.classList.toggle('hidden', showStrudel);
    progressionCard.classList.toggle('hidden', showStrudel);
    generate.element.classList.toggle('hidden', showStrudel);
    strudelCard.classList.toggle('hidden', !showStrudel);
    progressionEditor.set(progression, key.scaleType, { readOnly: s.linked });
    progressionNote.textContent = s.linked ? 'Following the song' : 'This instrument’s own progression';
    editInSong.classList.toggle('hidden', !s.linked);
    generate.refresh();
    stepGrid.refresh();
    strudel.refresh();
  }

  refresh();
  return {
    element,
    refresh,
    setPlayhead(playhead) {
      stepGrid.setPlayhead(playhead);
      progressionEditor.setPlaying(playhead ? playhead.bar % track.pattern.bars : null);
    },
  };
}
