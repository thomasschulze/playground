// Header bar: play/stop, tempo and which note sources are heard.

import { h, labelledSlider } from './dom.js';
import { MIN_BPM, MAX_BPM } from '../domain/timing.js';
import { SOURCE_ID_LIST, SOURCE_LABELS } from '../domain/source-ids.js';

/**
 * @param {{
 *   bpm: number,
 *   enabled: Record<import('../domain/source-ids.js').SourceId, boolean>,
 *   onPlayToggle: () => void,
 *   onBpmChange: (bpm: number) => void,
 *   onSourceEnabledChange: (id: import('../domain/source-ids.js').SourceId, enabled: boolean) => void,
 * }} deps `enabled` is only the initial state of the checkboxes; the player owns the truth
 */
export function createTransportPanel({ bpm, enabled, onPlayToggle, onBpmChange, onSourceEnabledChange }) {
  const playButton = h('button', { type: 'button', class: 'play', onClick: onPlayToggle, text: '▶ Play', 'aria-pressed': 'false' });
  const tempo = labelledSlider('Tempo', { min: MIN_BPM, max: MAX_BPM, step: 1, value: bpm }, (v) => `${v} BPM`, onBpmChange);

  const boxes = {};
  const sourceToggles = SOURCE_ID_LIST.map((id) => {
    const box = h('input', { type: 'checkbox', checked: enabled[id], onChange: () => onSourceEnabledChange(id, box.checked) });
    boxes[id] = box;
    return h('label', { class: 'check' }, box, ` ${SOURCE_LABELS[id]}`);
  });

  const element = h('header', { class: 'topbar' },
    h('h1', { text: 'Synth Lab' }),
    playButton,
    tempo,
    h('div', { class: 'sources' }, sourceToggles));

  return {
    element,
    setPlaying(isPlaying) {
      playButton.textContent = isPlaying ? '■ Stop' : '▶ Play';
      playButton.setAttribute('aria-pressed', String(isPlaying));
      playButton.classList.toggle('active', isPlaying);
    },
    /** Reflects a source being switched on or off from elsewhere in the app. */
    setSourceEnabled(id, isEnabled) {
      boxes[id].checked = isEnabled;
    },
  };
}
