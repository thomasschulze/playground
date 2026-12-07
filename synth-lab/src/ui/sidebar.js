// The navigation: the three instruments (colour dot, name, a tiny view of the bar of their pattern that plays, a shortcut chip),
// the song form and the mixer.

import { h, kbd } from './dom.js';
import { INSTRUMENT_IDS } from '../domain/instrument-defaults.js';
import { MIXER_VIEW, SONG_VIEW } from '../app/session-store.js';
import { STEPS_PER_CYCLE } from '../domain/timing.js';

/**
 * @param {{controller: import('../app/app-controller.js').AppController, onSelectRequest: (view: string) => void, onHelpRequest: () => void}} deps
 * @returns {{element: HTMLElement, refresh: () => void, setActive: (view: string) => void, setPlayhead: (position: {step: number, bar: number}|null) => void}}
 */
export function createSidebar({ controller, onSelectRequest, onHelpRequest }) {
  const items = new Map();

  function createItem(view, label, shortcut, colour, glyph = '≡') {
    const ticks = view === MIXER_VIEW || view === SONG_VIEW ? null : h('span', { class: 'ticks', 'aria-hidden': 'true' },
      Array.from({ length: STEPS_PER_CYCLE }, () => h('i')));
    const button = h('button', { type: 'button', class: 'nav-item', dataset: { view }, onClick: () => onSelectRequest(view) },
      colour ? h('span', { class: 'dot', 'aria-hidden': 'true' }) : h('span', { class: 'glyph', 'aria-hidden': 'true', text: glyph }),
      h('span', { class: 'nav-label', text: label }), ticks, kbd(shortcut));
    if (colour) button.style.setProperty('--inst', colour);
    items.set(view, { button, ticks });
    return button;
  }

  const element = h('nav', { class: 'sidebar', 'aria-label': 'Views' },
    h('div', { class: 'nav-section' }, 'Instruments'),
    ...INSTRUMENT_IDS.map((id, i) => createItem(id, controller.instrument(id).name, String(i + 1), controller.instrument(id).colour)),
    h('div', { class: 'nav-section' }, 'Arrange'),
    createItem(SONG_VIEW, 'Song', String(INSTRUMENT_IDS.length + 1)),
    createItem(MIXER_VIEW, 'Mixer', String(INSTRUMENT_IDS.length + 2), undefined, '◫'),
    h('span', { class: 'spacer' }),
    h('button', { type: 'button', class: 'nav-item subtle', onClick: onHelpRequest }, h('span', { class: 'glyph', 'aria-hidden': 'true', text: '?' }), h('span', { class: 'nav-label', text: 'Shortcuts' }), kbd('?')));

  let playhead = null;
  /** The bar of each pattern the ticks show: the one that is playing, else the first. */
  const shownBar = Object.fromEntries(INSTRUMENT_IDS.map((id) => [id, 0]));

  function drawTicks(id) {
    const pattern = controller.instrument(id).pattern;
    const offset = Math.min(shownBar[id], pattern.bars - 1) * STEPS_PER_CYCLE;
    [...items.get(id).ticks.children].forEach((tick, step) => tick.classList.toggle('on', pattern.step(offset + step).on));
  }

  function refresh() {
    INSTRUMENT_IDS.forEach(drawTicks);
  }

  return {
    element,
    refresh,
    setActive(view) {
      for (const [key, { button }] of items) {
        if (key === view) button.setAttribute('aria-current', 'page');
        else button.removeAttribute('aria-current');
      }
    },
    setPlayhead(position) {
      for (const id of INSTRUMENT_IDS) {
        const ticks = items.get(id).ticks.children;
        if (playhead !== null) ticks[playhead].classList.remove('now');
        const bar = position ? position.bar % controller.instrument(id).pattern.bars : 0;
        if (bar !== shownBar[id]) { shownBar[id] = bar; drawTicks(id); }
        if (position) ticks[position.step].classList.add('now');
      }
      playhead = position ? position.step : null;
    },
  };
}
