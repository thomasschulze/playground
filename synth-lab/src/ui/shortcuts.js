// Global keyboard shortcuts and the popover that lists them. Keys typed into a text field are never hijacked.
// One table of rows (`row(chips, label, bindings)`) defines both what the keys do and what the help popover shows, so the two
// cannot drift apart; the keys that select a view come from the VIEWS table, so a new instrument gets the next free number.

import { h, kbd } from './dom.js';
import { VIEWS, isInstrumentView } from '../app/views.js';

/** Is the user typing into this element? (Range sliders, buttons and checkboxes are not text entry.) */
const isTextEntry = (target) => target instanceof HTMLElement && (target.isContentEditable
  || target.tagName === 'TEXTAREA' || target.tagName === 'SELECT'
  || (target.tagName === 'INPUT' && !['range', 'checkbox', 'radio', 'button'].includes(target.type)));

/**
 * @param {{controller: import('../app/app-controller.js').AppController}} deps
 * @returns {{element: HTMLElement, toggleHelp: () => void, dispose: () => void}}
 */
export function createShortcuts({ controller }) {
  const popover = h('div', { class: 'popover hidden', role: 'dialog', 'aria-label': 'Keyboard shortcuts' });
  const toggleHelp = () => popover.classList.toggle('hidden');

  // What the keys act on: the instrument that is showing (the instrument keys do nothing on the Song and Mixer views).
  const withInstrument = (work) => () => {
    if (isInstrumentView(controller.view)) work(controller.track(controller.view), controller.view);
  };
  const toggleMixer = (part) => withInstrument((track) => track.instrument.setMixer({ [part]: !track.instrument.get('mixer')[part] }));

  /** @type {{chips: string[], label: string, bindings: Record<string, () => void>}[]} */
  const rows = [];
  const row = (chips, label, bindings) => rows.push({ chips, label, bindings });

  row(['Space'], 'Play / stop', { ' ': () => controller.togglePlay() });
  const instrumentViews = VIEWS.filter((view) => view.kind === 'instrument' && view.shortcut);
  row(instrumentViews.map((view) => view.shortcut), `Select ${instrumentViews.map((view) => controller.track(view.id).name).join(', ')}`,
    Object.fromEntries(instrumentViews.map((view) => [view.shortcut, () => controller.selectView(view.id)])));
  for (const view of VIEWS.filter((entry) => entry.kind !== 'instrument' && entry.shortcut)) {
    row([view.shortcut], view.id === 'song' ? 'Song form' : view.label, { [view.shortcut]: () => controller.selectView(view.id) });
  }
  row(['Q', 'W'], 'Sequencer face / Synth face', {
    q: withInstrument((track, id) => controller.ui.setFace(id, 'sequencer')),
    w: withInstrument((track, id) => controller.ui.setFace(id, 'synth')),
  });
  row(['A'], 'Toggle Advanced controls', { a: withInstrument((track, id) => controller.ui.setAdvanced(id, !controller.ui.advanced(id))) });
  row(['G'], 'Generate a new pattern', { g: withInstrument((track) => track.generate()) });
  row(['E'], 'Toggle Evolve', { e: withInstrument((track) => track.instrument.setEvolveSettings({ enabled: !track.instrument.get('evolveSettings').enabled })) });
  row(['L'], 'Lock / unlock the pattern', { l: withInstrument((track) => track.instrument.setLocked(!track.instrument.get('locked'))) });
  row(['M', 'S'], 'Mute / solo the instrument', { m: toggleMixer('mute'), s: toggleMixer('solo') });
  row(['?'], 'Show this list', { '?': toggleHelp });
  const actions = { ...Object.assign({}, ...rows.map((entry) => entry.bindings)), Escape: () => popover.classList.add('hidden') };

  popover.append(
    h('h2', { text: 'Keyboard shortcuts' }),
    h('dl', {}, rows.flatMap((entry) => [h('dt', {}, ...entry.chips.map((chip) => kbd(chip))), h('dd', { text: entry.label })])),
    h('p', { class: 'hint', text: 'Shortcuts are off while you type in a field.' }));

  const onKeyDown = (event) => {
    if (event.ctrlKey || event.metaKey || event.altKey || isTextEntry(event.target)) return;
    const action = actions[event.key.length === 1 ? event.key.toLowerCase() : event.key];
    if (!action) return;
    event.preventDefault();
    action();
  };
  window.addEventListener('keydown', onKeyDown);

  return { element: popover, toggleHelp, dispose: () => window.removeEventListener('keydown', onKeyDown) };
}
