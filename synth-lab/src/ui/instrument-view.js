// The detail view of one instrument: a title row (name, mute/solo, Advanced, Sequencer | Synth) and the two faces of the
// same instrument. The faces are both kept in the document, so scroll position and focus survive flipping.

import { h } from './dom.js';
import { createSegmented, createSwitch } from './controls.js';
import { createSequencerFace } from './sequencer-face.js';
import { createSynthFace } from './synth-face.js';
import { GENERATOR_MODES } from '../domain/pattern-generation.js';
import { scaleTypeLabel } from '../domain/theory.js';

/**
 * @param {{id: string, controller: import('../app/app-controller.js').AppController, onError: (message: string) => void}} deps
 * @returns {{element: HTMLElement, refresh: () => void, setPlayhead: (position: {step: number, bar: number}|null) => void}}
 */
export function createInstrumentView({ id, controller, onError }) {
  const initial = controller.instrument(id);
  const sequencer = createSequencerFace({ id, controller });
  const synth = createSynthFace({ id, controller, onError });

  const face = createSegmented({ label: 'Face', value: initial.face,
    options: [{ id: 'sequencer', label: 'Sequencer' }, { id: 'synth', label: 'Synth' }],
    onChange: (value) => controller.setFace(id, value) });
  const advanced = createSwitch({ label: 'Advanced', hint: 'Show the advanced controls (A)', value: initial.advanced,
    onChange: (value) => controller.setAdvanced(id, value) });
  const mute = h('button', { type: 'button', class: 'chip-button mute', text: 'M', title: 'Mute (M)', 'aria-label': 'Mute',
    onClick: () => controller.setMixer(id, { mute: !controller.instrument(id).mixer.mute }) });
  const solo = h('button', { type: 'button', class: 'chip-button solo', text: 'S', title: 'Solo (S)', 'aria-label': 'Solo',
    onClick: () => controller.setMixer(id, { solo: !controller.instrument(id).mixer.solo }) });
  const subtitle = h('span', { class: 'subtitle' });

  const title = h('header', { class: 'view-title' },
    h('span', { class: 'dot', 'aria-hidden': 'true' }),
    h('h1', { text: initial.name }),
    subtitle,
    h('span', { class: 'spacer' }),
    h('div', { class: 'title-actions' }, mute, solo, advanced.element, face.element));

  const element = h('section', { class: 'instrument-view', 'aria-label': initial.name, dataset: { instrument: id } },
    title, sequencer.element, synth.element);
  element.style.setProperty('--inst', initial.colour);

  function refresh() {
    const s = controller.instrument(id);
    face.set(s.face);
    advanced.set(s.advanced);
    mute.setAttribute('aria-pressed', String(s.mixer.mute));
    solo.setAttribute('aria-pressed', String(s.mixer.solo));
    const { key, progression } = controller.context(id);
    const mode = GENERATOR_MODES.find((m) => m.id === s.generator.mode);
    subtitle.textContent = `${mode.label} · ${key.root} ${scaleTypeLabel(key.scaleType)} · ${progression.length} ${progression.length === 1 ? 'bar' : 'bars'}${s.linked ? '' : ' · own key'}`;
    sequencer.element.classList.toggle('hidden', s.face !== 'sequencer');
    synth.element.classList.toggle('hidden', s.face !== 'synth');
    sequencer.refresh();
    synth.refresh();
  }

  refresh();
  return { element, refresh, setPlayhead: sequencer.setPlayhead };
}
