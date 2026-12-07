// The mixer: one strip per instrument (sends, pan, meter, fader, mute, solo) plus the master strip. It shows the same state
// as the instrument views (the controller owns it), so a fader moved here moves there.

import { h } from './dom.js';
import { createKnob } from './knob.js';
import { createFader, createMeter } from './controls.js';
import { fxDef } from '../domain/fx-params.js';
import { INSTRUMENT_IDS, MIN_VOLUME_DB, MAX_VOLUME_DB, PAN_DEF } from '../domain/instrument-defaults.js';

const formatDb = (db) => (db <= MIN_VOLUME_DB ? '−∞ dB' : `${db > 0 ? '+' : db < 0 ? '−' : ''}${Math.abs(db).toFixed(1)} dB`);
const formatPan = (pan) => (Math.abs(pan) < 0.005 ? 'C' : `${pan < 0 ? 'L' : 'R'}${Math.round(Math.abs(pan) * 100)}`);

/**
 * @param {{controller: import('../app/app-controller.js').AppController, meters: {watch: (id: string, listener: (level: number) => void) => void}}} deps
 * @returns {{element: HTMLElement, refresh: () => void}}
 */
export function createMixerView({ controller, meters }) {
  const strips = INSTRUMENT_IDS.map((id) => createStrip(id));
  const master = createMasterStrip();
  const element = h('section', { class: 'mixer-view', 'aria-label': 'Mixer' },
    h('header', { class: 'view-title' }, h('h1', { text: 'Mixer' }), h('span', { class: 'subtitle', text: 'Levels, pan and effect sends for the three instruments' })),
    h('div', { class: 'strips' }, ...strips.map((s) => s.element), master.element));

  function createStrip(id) {
    const state = () => controller.instrument(id);
    const initial = state();
    const dot = h('span', { class: 'dot', 'aria-hidden': 'true' });
    const delaySend = createKnob({ def: fxDef('delayMix'), label: 'Delay', small: true, value: initial.fx.delayMix, onChange: (v) => controller.setFx(id, { delayMix: v }) });
    const reverbSend = createKnob({ def: fxDef('reverbMix'), label: 'Reverb', small: true, value: initial.fx.reverbMix, onChange: (v) => controller.setFx(id, { reverbMix: v }) });
    const pan = createKnob({ def: PAN_DEF, label: 'Pan', small: true, value: initial.mixer.pan, format: formatPan, onChange: (v) => controller.setMixer(id, { pan: v }) });
    const readout = h('output', { class: 'db' });
    const fader = createFader({ label: `${initial.name} volume`, min: MIN_VOLUME_DB, max: MAX_VOLUME_DB, value: initial.mixer.volumeDb, reset: 0, format: formatDb,
      onChange: (v) => controller.setMixer(id, { volumeDb: v }) });
    const meter = createMeter({ label: `${initial.name} level` });
    meters.watch(id, meter.set);
    const mute = h('button', { type: 'button', class: 'chip-button mute', text: 'M', 'aria-label': `Mute ${initial.name}`, onClick: () => controller.setMixer(id, { mute: !state().mixer.mute }) });
    const solo = h('button', { type: 'button', class: 'chip-button solo', text: 'S', 'aria-label': `Solo ${initial.name}`, onClick: () => controller.setMixer(id, { solo: !state().mixer.solo }) });
    const element = h('div', { class: 'strip', dataset: { instrument: id } },
      h('header', { class: 'strip-head' }, dot, h('span', { text: initial.name })),
      h('div', { class: 'strip-knobs' }, delaySend.element, reverbSend.element, pan.element),
      h('div', { class: 'strip-level' }, fader.element, meter.element),
      readout,
      h('div', { class: 'strip-buttons' }, mute, solo));
    element.style.setProperty('--inst', initial.colour);
    return {
      element,
      refresh() {
        const s = state();
        delaySend.set(s.fx.delayMix);
        reverbSend.set(s.fx.reverbMix);
        pan.set(s.mixer.pan);
        fader.set(s.mixer.volumeDb);
        readout.textContent = formatDb(s.mixer.volumeDb);
        mute.setAttribute('aria-pressed', String(s.mixer.mute));
        solo.setAttribute('aria-pressed', String(s.mixer.solo));
      },
    };
  }

  function createMasterStrip() {
    const readout = h('output', { class: 'db' });
    const fader = createFader({ label: 'Master volume', min: MIN_VOLUME_DB, max: MAX_VOLUME_DB, value: controller.masterDb, reset: 0, format: formatDb,
      onChange: (v) => controller.setMasterVolume(v) });
    const meter = createMeter({ label: 'Master level' });
    meters.watch('master', meter.set);
    const element = h('div', { class: 'strip master' },
      h('header', { class: 'strip-head' }, h('span', { text: 'Master' })),
      h('div', { class: 'strip-knobs spacer-knobs' }),
      h('div', { class: 'strip-level' }, fader.element, meter.element),
      readout);
    return { element, refresh() { fader.set(controller.masterDb); readout.textContent = formatDb(controller.masterDb); } };
  }

  function refresh() {
    strips.forEach((strip) => strip.refresh());
    master.refresh();
  }

  refresh();
  return { element, refresh };
}
