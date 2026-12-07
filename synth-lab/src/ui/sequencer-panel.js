// Piano-roll step sequencer: rows are notes (high to low), columns are the steps of one bar.
// It renders whatever the PatternStore holds and edits it through `edit`, so there is no second copy to keep in sync.

import { h, panel } from './dom.js';
import { STEPS_PER_CYCLE } from '../domain/timing.js';
import { noteToMidi, pitchClass } from '../domain/theory.js';

/**
 * @param {{
 *   patternStore: import('../app/pattern-store.js').PatternStore,
 *   getRowNotes: () => string[],
 *   getRoot: () => string,
 *   onAuditionRequest: (note: string) => void,
 *   subscribe: (listener: (event: import('../app/app-controller.js').AppEvent) => void) => () => void,
 * }} deps `getRowNotes` the notes of the current key; notes used by the pattern but outside it get a row too.
 *   `onAuditionRequest` fires when the user places a note or clicks a note name. `subscribe` is the controller's:
 *   the panel redraws its rows when a `generatorOptions` event says the key changed.
 * @returns {{element: HTMLElement, refresh: () => void, setPlayhead: (step: number|null) => void, dispose: () => void}}
 *   `setPlayhead(null)` hides the playhead
 */
export function createSequencerPanel({ patternStore, getRowNotes, getRoot, onAuditionRequest, subscribe }) {
  const grid = h('div', { class: 'seq-grid', role: 'grid', 'aria-label': 'Step sequencer' });
  let cells = []; // { note, step, element }
  let columns = [];
  let structureKey = '';
  let playhead = null;
  let frame = null;

  const rowNotes = () => [...new Set([...getRowNotes(), ...patternStore.get().usedNotes()])]
    .sort((a, b) => noteToMidi(b) - noteToMidi(a));

  const isRootRow = (note) => pitchClass(note) === getRoot();

  function rebuild(rows) {
    cells = [];
    columns = Array.from({ length: STEPS_PER_CYCLE }, () => []);
    grid.replaceChildren();
    grid.style.setProperty('--steps', STEPS_PER_CYCLE);
    for (const note of rows) {
      grid.append(h('button', { type: 'button', class: `seq-label${isRootRow(note) ? ' root' : ''}`, text: note, onClick: () => onAuditionRequest(note) }));
      for (let step = 0; step < STEPS_PER_CYCLE; step++) {
        const element = h('button', {
          type: 'button',
          class: `seq-cell${step % 4 === 0 ? ' beat' : ''}${isRootRow(note) ? ' root' : ''}`,
          'aria-label': `${note} step ${step + 1}`,
          onClick: () => {
            patternStore.edit((pattern) => pattern.toggle(step, note));
            if (patternStore.get().has(step, note)) onAuditionRequest(note);
          },
        });
        cells.push({ note, step, element });
        columns[step].push(element);
        grid.append(element);
      }
    }
  }

  function refreshCells() {
    const pattern = patternStore.get();
    for (const { note, step, element } of cells) {
      const on = pattern.has(step, note);
      element.classList.toggle('on', on);
      element.setAttribute('aria-pressed', String(on));
    }
  }

  /** Re-reads the store and the key: rebuilds the grid only when its rows changed, so keyboard focus survives edits. */
  function refresh() {
    const rows = rowNotes();
    const key = `${getRoot()}|${rows.join(',')}`;
    if (key !== structureKey) {
      structureKey = key;
      rebuild(rows);
    }
    refreshCells();
    setPlayhead(playhead);
  }

  function setPlayhead(step) {
    columns[playhead ?? -1]?.forEach((element) => element.classList.remove('playhead'));
    playhead = step;
    columns[playhead ?? -1]?.forEach((element) => element.classList.add('playhead'));
  }

  // Store changes can arrive from the audio clock (evolve); draw them at most once per frame.
  const unsubscribe = patternStore.subscribe(() => {
    if (frame === null) frame = requestAnimationFrame(() => { frame = null; refresh(); });
  });

  const unsubscribeApp = subscribe((event) => { if (event.type === 'generatorOptions') refresh(); });

  refresh();
  const toolbar = h('div', { class: 'toolbar' },
    h('button', { type: 'button', text: 'Clear', onClick: () => patternStore.edit((pattern) => pattern.clear()) }),
    h('span', { class: 'hint', text: 'Click cells to place notes · click a note name to hear it' }));

  return {
    element: panel('Step sequencer', toolbar, h('div', { class: 'seq-scroll' }, grid)),
    refresh,
    setPlayhead,
    dispose() {
      unsubscribe();
      unsubscribeApp();
      if (frame !== null) cancelAnimationFrame(frame);
    },
  };
}
