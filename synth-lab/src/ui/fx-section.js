// Delay and reverb of one instrument. With Sync on, the delay time and the reverb length/pre-delay are musical divisions of
// the header tempo (shown with the seconds they currently come to); with Sync off they are free times.

import { h } from './dom.js';
import { createKnob } from './knob.js';
import { createSwitch, createSelect } from './controls.js';
import { fxDef, toFxSettings } from '../domain/fx-params.js';
import { DIVISIONS, REVERB_LENGTHS } from '../domain/tempo-sync.js';

const choices = (list) => list.map((d) => ({ id: d.id, label: d.label }));
const milliseconds = (seconds) => (seconds >= 1 ? `${seconds.toFixed(2)} s` : `${Math.round(seconds * 1000)} ms`);

/**
 * @param {{id: import('../domain/instrument-definitions.js').InstrumentId, controller: import('../app/app-controller.js').AppController}} deps
 * @returns {{element: HTMLElement, refresh: () => void}}
 */
export function createFxSection({ id, controller }) {
  const track = controller.track(id);
  const fx = () => track.get('fx');
  const initial = fx();
  const set = (patch) => track.setFx(patch);

  const knob = (key, label) => createKnob({ def: fxDef(key), label, value: initial[key], onChange: (value) => set({ [key]: value }) });
  const knobs = {
    delayTimeMs: knob('delayTimeMs', 'Time'), delayFeedback: knob('delayFeedback', 'Feedback'), delayTone: knob('delayTone', 'Tone'),
    delaySend: knob('delaySend', 'Send'),
    reverbDecaySeconds: knob('reverbDecaySeconds', 'Decay'), reverbPreDelayMs: knob('reverbPreDelayMs', 'Pre-delay'), reverbSend: knob('reverbSend', 'Send'),
  };
  const delaySync = createSwitch({ label: 'Sync to tempo', value: initial.delaySync, onChange: (value) => set({ delaySync: value }) });
  const delayDivision = createSelect({ label: 'Time', options: choices(DIVISIONS), value: initial.delayDivision, onChange: (value) => set({ delayDivision: value }) });
  const reverbSync = createSwitch({ label: 'Sync to tempo', value: initial.reverbSync, onChange: (value) => set({ reverbSync: value }) });
  const reverbLength = createSelect({ label: 'Length', options: choices(REVERB_LENGTHS), value: initial.reverbLength, onChange: (value) => set({ reverbLength: value }) });
  const reverbPre = createSelect({ label: 'Pre-delay', options: choices(DIVISIONS), value: initial.reverbPreDivision, onChange: (value) => set({ reverbPreDivision: value }) });
  const delayReadout = h('span', { class: 'readout' });
  const reverbReadout = h('span', { class: 'readout' });

  const delayCard = h('section', { class: 'card fx', 'aria-label': 'Delay' },
    h('header', { class: 'card-head' }, h('h3', { text: 'Delay' }), delayReadout, h('span', { class: 'spacer' }), delaySync.element),
    h('div', { class: 'knob-row' }, delayDivision.element, knobs.delayTimeMs.element, knobs.delayFeedback.element, knobs.delayTone.element, knobs.delaySend.element));
  const reverbCard = h('section', { class: 'card fx', 'aria-label': 'Reverb' },
    h('header', { class: 'card-head' }, h('h3', { text: 'Reverb' }), reverbReadout, h('span', { class: 'spacer' }), reverbSync.element),
    h('div', { class: 'knob-row' }, reverbLength.element, reverbPre.element, knobs.reverbDecaySeconds.element, knobs.reverbPreDelayMs.element, knobs.reverbSend.element));

  const element = h('div', { class: 'fx-row' }, delayCard, reverbCard);

  function refresh() {
    const f = fx();
    for (const [key, k] of Object.entries(knobs)) k.set(f[key]);
    delaySync.set(f.delaySync);
    delayDivision.set(f.delayDivision);
    reverbSync.set(f.reverbSync);
    reverbLength.set(f.reverbLength);
    reverbPre.set(f.reverbPreDivision);
    delayDivision.element.classList.toggle('hidden', !f.delaySync);
    knobs.delayTimeMs.element.classList.toggle('hidden', f.delaySync);
    reverbLength.element.classList.toggle('hidden', !f.reverbSync);
    reverbPre.element.classList.toggle('hidden', !f.reverbSync);
    knobs.reverbDecaySeconds.element.classList.toggle('hidden', f.reverbSync);
    knobs.reverbPreDelayMs.element.classList.toggle('hidden', f.reverbSync);
    const s = toFxSettings(f, controller.bpm);
    delayReadout.textContent = `${milliseconds(s.delayTimeSeconds)} @ ${controller.bpm} BPM`;
    reverbReadout.textContent = `${milliseconds(s.reverbDecaySeconds)} tail · ${milliseconds(s.reverbPreDelaySeconds)} pre-delay`;
  }

  refresh();
  return { element, refresh };
}
