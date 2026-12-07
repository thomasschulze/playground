// The detail view of one instrument: a title row (name, mute/solo, Advanced, Sequencer | Synth) and the two faces of the
// same instrument. The faces are both kept in the document, so scroll position and focus survive flipping.

import { h } from './dom.js';
import { createSegmented, createSwitch } from './controls.js';
import { createSequencerFace } from './sequencer-face.js';
import { createSynthFace } from './synth-face.js';
import { modeLabel } from '../domain/pattern-generation.js';
import { scaleTypeLabel } from '../domain/theory.js';
import { FACES, SEQUENCER_FACE, SYNTH_FACE } from '../app/ui-state.js';
import { instrumentColour } from './instrument-theme.js';

/**
 * @param {{id: import('../domain/instrument-definitions.js').InstrumentId, controller: import('../app/app-controller.js').AppController}} deps
 * @returns {{element: HTMLElement, refresh: () => void, setPlayhead: (playhead: {step: number, bar: number}|null) => void}}
 */
export function createInstrumentView({ id, controller }) {
  const track = controller.track(id);
  const { ui } = controller;
  const sequencer = createSequencerFace({ id, controller });
  const synth = createSynthFace({ id, controller });

  const face = createSegmented({ label: 'Face', value: ui.face(id), options: FACES, onChange: (value) => ui.setFace(id, value) });
  const advanced = createSwitch({ label: 'Advanced', hint: 'Show the advanced controls (A)', value: ui.advanced(id),
    onChange: (value) => ui.setAdvanced(id, value) });
  const mute = h('button', { type: 'button', class: 'chip-button mute', text: 'M', title: 'Mute (M)', 'aria-label': 'Mute',
    onClick: () => track.toggleMute() });
  const solo = h('button', { type: 'button', class: 'chip-button solo', text: 'S', title: 'Solo (S)', 'aria-label': 'Solo',
    onClick: () => track.toggleSolo() });
  const subtitle = h('span', { class: 'subtitle' });

  const title = h('header', { class: 'view-title' },
    h('span', { class: 'dot', 'aria-hidden': 'true' }),
    h('h1', { text: track.name }),
    subtitle,
    h('span', { class: 'spacer' }),
    h('div', { class: 'title-actions' }, mute, solo, advanced.element, face.element));

  const element = h('section', { class: 'instrument-view', 'aria-label': track.name, dataset: { instrument: id } },
    title, sequencer.element, synth.element);
  element.style.setProperty('--inst', instrumentColour(id));

  function refresh() {
    const mixer = track.get('mixer');
    const showing = ui.face(id);
    face.set(showing);
    advanced.set(ui.advanced(id));
    mute.setAttribute('aria-pressed', String(mixer.mute));
    solo.setAttribute('aria-pressed', String(mixer.solo));
    const { key, progression } = track.context();
    subtitle.textContent = `${modeLabel(track.get('generatorOptions').mode)} · ${key.root} ${scaleTypeLabel(key.scaleType)} · ${progression.length} ${progression.length === 1 ? 'bar' : 'bars'}${track.get('linked') ? '' : ' · own key'}`;
    sequencer.element.classList.toggle('hidden', showing !== SEQUENCER_FACE);
    synth.element.classList.toggle('hidden', showing !== SYNTH_FACE);
    sequencer.refresh();
    synth.refresh();
  }

  refresh();
  return { element, refresh, setPlayhead: sequencer.setPlayhead };
}
