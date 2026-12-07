// On-screen piano plus computer-keyboard playing (a w s e d f t g y h u j k o l p ;  /  z x = octave down/up).

import { h, panel } from './dom.js';
import { midiToNote, noteToMidi } from '../domain/theory.js';
import { clamp } from '../domain/math.js';

const COMPUTER_KEYS = ['a', 'w', 's', 'e', 'd', 'f', 't', 'g', 'y', 'h', 'u', 'j', 'k', 'o', 'l', 'p', ';'];
const BLACK_OFFSETS = new Set([1, 3, 6, 8, 10]);
const KEY_COUNT = 25; // two octaves plus the closing C
const MIN_OCTAVE = 1;
const MAX_OCTAVE = 6;

const isTyping = (target) => target instanceof HTMLElement && ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName);

/**
 * @param {{engine: import('../audio/sound-engine.js').SoundEngine, ensureAudio: () => Promise<unknown>,
 *   onError?: (message: string) => void, octave?: number}} deps `onError` hears about audio that could not start
 * @returns {{element: HTMLElement, dispose: () => void}} `dispose` removes the window listeners
 */
export function createKeyboardPanel({ engine, ensureAudio, onError = () => {}, octave = 3 }) {
  let baseOctave = octave;
  const held = new Set();
  const keyElements = new Map();
  const octaveLabel = h('span', { class: 'octave-label' });
  const piano = h('div', { class: 'piano', role: 'group', 'aria-label': 'Piano keyboard' });

  const baseMidi = () => noteToMidi(`C${baseOctave}`);

  async function press(note) {
    if (held.has(note)) return;
    held.add(note);
    keyElements.get(note)?.classList.add('down');
    try {
      await ensureAudio();
    } catch (error) {
      held.delete(note);
      keyElements.get(note)?.classList.remove('down');
      onError(error?.message ?? String(error));
      return;
    }
    if (held.has(note)) engine.noteOn(note);
  }

  function release(note) {
    if (!held.delete(note)) return;
    keyElements.get(note)?.classList.remove('down');
    engine.noteOff(note);
  }

  const releaseAll = () => [...held].forEach(release);

  function render() {
    keyElements.clear();
    piano.replaceChildren();
    octaveLabel.textContent = `Octave ${baseOctave}–${baseOctave + 2}`;
    const whiteCount = Array.from({ length: KEY_COUNT }, (_, i) => i).filter((i) => !BLACK_OFFSETS.has(i % 12)).length;
    let whiteIndex = 0;
    for (let i = 0; i < KEY_COUNT; i++) {
      const note = midiToNote(baseMidi() + i);
      const isBlack = BLACK_OFFSETS.has(i % 12);
      const key = h('button', {
        type: 'button',
        class: `key ${isBlack ? 'black' : 'white'}`,
        'aria-label': note,
        dataset: { note },
        onPointerdown: (event) => { event.preventDefault(); press(note); },
        onPointerup: () => release(note),
        onPointerleave: () => release(note),
        onPointercancel: () => release(note),
      });
      if (isBlack) {
        key.style.left = `${(whiteIndex / whiteCount) * 100}%`;
      } else {
        key.style.width = `${100 / whiteCount}%`;
        whiteIndex++;
      }
      keyElements.set(note, key);
      piano.append(key);
    }
  }

  function shiftOctave(delta) {
    releaseAll();
    baseOctave = clamp(baseOctave + delta, MIN_OCTAVE, MAX_OCTAVE);
    render();
  }

  const noteForKey = (key) => {
    const index = COMPUTER_KEYS.indexOf(key);
    return index < 0 ? null : midiToNote(baseMidi() + index);
  };

  const onKeyDown = (event) => {
    if (event.repeat || event.ctrlKey || event.metaKey || event.altKey || isTyping(event.target)) return;
    const key = event.key.toLowerCase();
    if (key === 'z') return shiftOctave(-1);
    if (key === 'x') return shiftOctave(1);
    const note = noteForKey(key);
    if (note) press(note);
  };
  const onKeyUp = (event) => {
    const note = noteForKey(event.key.toLowerCase());
    if (note) release(note);
  };
  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  window.addEventListener('blur', releaseAll);

  render();
  const toolbar = h('div', { class: 'toolbar' },
    h('button', { type: 'button', text: '− Octave', onClick: () => shiftOctave(-1) }),
    octaveLabel,
    h('button', { type: 'button', text: '+ Octave', onClick: () => shiftOctave(1) }),
    h('span', { class: 'hint', text: 'Play with the mouse or keys A–; (Z / X change octave)' }));

  return {
    element: panel('Keyboard', toolbar, piano),
    dispose() {
      releaseAll();
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', releaseAll);
    },
  };
}
