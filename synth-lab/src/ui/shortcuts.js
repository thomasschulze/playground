// Global keyboard shortcuts and the popover that lists them. Keys typed into a text field are never hijacked.

import { h, kbd } from './dom.js';
import { INSTRUMENT_IDS } from '../domain/instrument-defaults.js';
import { MIXER_VIEW, SONG_VIEW } from '../app/session-store.js';

const LIST = [
  ['Space', 'Play / stop'],
  ['1 2 3', 'Select Bass, Lead, Arp'],
  ['4', 'Song form'],
  ['5', 'Mixer'],
  ['Q  W', 'Sequencer face / Synth face'],
  ['A', 'Toggle Advanced controls'],
  ['G', 'Generate a new pattern'],
  ['E', 'Toggle Evolve'],
  ['L', 'Lock / unlock the pattern'],
  ['M  S', 'Mute / solo the instrument'],
  ['?', 'Show this list'],
];

/** Is the user typing into this element? (Range sliders, buttons and checkboxes are not text entry.) */
const isTextEntry = (target) => target instanceof HTMLElement && (target.isContentEditable
  || target.tagName === 'TEXTAREA' || target.tagName === 'SELECT'
  || (target.tagName === 'INPUT' && !['range', 'checkbox', 'radio', 'button'].includes(target.type)));

/**
 * @param {{controller: import('../app/app-controller.js').AppController}} deps
 * @returns {{element: HTMLElement, toggleHelp: () => void, dispose: () => void}}
 */
export function createShortcuts({ controller }) {
  const popover = h('div', { class: 'popover hidden', role: 'dialog', 'aria-label': 'Keyboard shortcuts' },
    h('h2', { text: 'Keyboard shortcuts' }),
    h('dl', {}, LIST.flatMap(([keys, text]) => [h('dt', {}, ...keys.split(/\s{2,}|\s(?=\S)/).map((k) => kbd(k))), h('dd', { text })])),
    h('p', { class: 'hint', text: 'Shortcuts are off while you type in a field.' }));

  const toggleHelp = () => popover.classList.toggle('hidden');
  const current = () => (INSTRUMENT_IDS.includes(controller.view) ? controller.view : null);

  const actions = {
    ' ': () => controller.togglePlay(),
    '?': toggleHelp,
    Escape: () => popover.classList.add('hidden'),
    4: () => controller.selectView(SONG_VIEW),
    5: () => controller.selectView(MIXER_VIEW),
    q: (id) => id && controller.setFace(id, 'sequencer'),
    w: (id) => id && controller.setFace(id, 'synth'),
    a: (id) => id && controller.setAdvanced(id, !controller.instrument(id).advanced),
    g: (id) => id && controller.generate(id),
    e: (id) => id && controller.setEvolve(id, { enabled: !controller.instrument(id).evolve.enabled }),
    l: (id) => id && controller.setLocked(id, !controller.instrument(id).locked),
    m: (id) => id && controller.setMixer(id, { mute: !controller.instrument(id).mixer.mute }),
    s: (id) => id && controller.setMixer(id, { solo: !controller.instrument(id).mixer.solo }),
  };
  INSTRUMENT_IDS.forEach((id, i) => { actions[String(i + 1)] = () => controller.selectView(id); });

  const onKeyDown = (event) => {
    if (event.ctrlKey || event.metaKey || event.altKey || isTextEntry(event.target)) return;
    const action = actions[event.key.length === 1 ? event.key.toLowerCase() : event.key];
    if (!action) return;
    event.preventDefault();
    action(current());
  };
  window.addEventListener('keydown', onKeyDown);

  return { element: popover, toggleHelp, dispose: () => window.removeEventListener('keydown', onKeyDown) };
}
