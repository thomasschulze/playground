// A chord progression as chips ("i VI III VII"): one chip per bar with a stepper for its scale degree, and [−] [+] to
// take a bar off or add one. Used for the song's progression (Song view) and for an instrument's own (sequencer view).

import { h } from './dom.js';
import { chordLabel } from '../domain/theory.js';
import { MIN_PROGRESSION_BARS, MAX_PROGRESSION_BARS, withBarAdded, withBarRemoved, withDegreeStepped } from '../domain/progression.js';

/**
 * @param {{label: string, onChange: (progression: number[]) => void}} deps  `onChange` fires for user input only
 * @returns {{element: HTMLElement, set: (progression: number[], scaleType: string, options?: {readOnly?: boolean}) => void, setPlaying: (bar: number|null) => void}}
 *   `set` shows a progression; `setPlaying` marks the chip of the bar that sounds
 */
export function createProgressionEditor({ label, onChange }) {
  let progression = [];
  let scaleType = 'aeolian';
  let readOnly = false;

  const remove = h('button', { type: 'button', class: 'icon-button', text: '−', 'aria-label': 'Remove the last bar', title: 'Remove the last bar',
    onClick: () => onChange(withBarRemoved(progression)) });
  const add = h('button', { type: 'button', class: 'icon-button', text: '+', 'aria-label': 'Add a bar', title: 'Add a bar',
    onClick: () => onChange(withBarAdded(progression)) });
  const chips = h('div', { class: 'chips', role: 'group', 'aria-label': label });
  const summary = h('span', { class: 'chip-summary' });
  const element = h('div', { class: 'progression' }, chips, h('div', { class: 'chip-tools' }, remove, add), summary);

  const step = (bar, delta) => onChange(withDegreeStepped(progression, bar, delta));

  function draw() {
    chips.replaceChildren(...progression.map((degree, bar) => {
      const name = chordLabel(scaleType, degree);
      return h('div', { class: 'chip', dataset: { bar: String(bar) } },
        h('button', { type: 'button', class: 'chip-step', text: '‹', disabled: readOnly, 'aria-label': `Bar ${bar + 1} chord down`, onClick: () => step(bar, -1) }),
        h('span', { class: 'chip-name', text: name, title: `Bar ${bar + 1}` }),
        h('button', { type: 'button', class: 'chip-step', text: '›', disabled: readOnly, 'aria-label': `Bar ${bar + 1} chord up`, onClick: () => step(bar, 1) }));
    }));
    remove.disabled = readOnly || progression.length <= MIN_PROGRESSION_BARS;
    add.disabled = readOnly || progression.length >= MAX_PROGRESSION_BARS;
    element.classList.toggle('read-only', readOnly);
    summary.textContent = `${progression.length} ${progression.length === 1 ? 'bar' : 'bars'}`;
  }

  return {
    element,
    set(next, nextScaleType, { readOnly: lock = false } = {}) {
      progression = [...next];
      scaleType = nextScaleType;
      readOnly = lock;
      draw();
    },
    setPlaying(bar) {
      [...chips.children].forEach((chip, index) => chip.classList.toggle('now', index === bar));
    },
  };
}
