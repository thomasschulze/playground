// Harmony and change over time: chord progressions as Strudel code, and the "evolve" switch for the sequencer.

import { h, panel, labelledSelect } from './dom.js';
import { PROGRESSION_MODES } from '../domain/theory.js';

/**
 * @param {{
 *   evolve: boolean,
 *   everyBars: number,
 *   onProgressionRequest: (request: {mode: string}) => void,
 *   onEvolveChange: (enabled: boolean) => void,
 * }} deps `evolve` is the initial state of the checkbox
 */
export function createArrangementPanel({ evolve, everyBars, onProgressionRequest, onEvolveChange }) {
  let mode = PROGRESSION_MODES[0];

  const progression = h('div', { class: 'toolbar' },
    labelledSelect('Mode', PROGRESSION_MODES.map((m) => [m, m]), mode, (v) => { mode = v; }),
    h('button', { type: 'button', text: 'Chord progression → Strudel', onClick: () => onProgressionRequest({ mode }) }));

  const evolveBox = h('input', { type: 'checkbox', checked: evolve, onChange: () => onEvolveChange(evolveBox.checked) });
  const evolveRow = h('div', { class: 'toolbar' },
    h('label', { class: 'check' }, evolveBox, ` Evolve the sequencer pattern every ${everyBars} bars`));

  return { element: panel('Progression & evolve', progression, evolveRow) };
}
