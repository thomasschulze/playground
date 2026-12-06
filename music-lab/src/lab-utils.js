// Pure helpers of the music lab (no Web Audio, runs in Node): timeline maths, WAV encoding, spec validation.

import { SCALES, BASS_PATTERNS } from './music-theory.js';
import { PRESETS } from './instruments.js';
import { DRUM_PATTERNS } from './music-tracks.js';

export const LAYER_NAMES = Object.freeze(['bass', 'pad', 'arp', 'lead', 'drums']);
export const ARP_PATTERNS = Object.freeze(['up16', 'updown16', 'up8', 'broken8', 'random8', 'sparse']);
export const DRUM_VOICES = Object.freeze(['kick', 'snare', 'hat', 'openhat', 'tom', 'clap', 'shaker', 'rim']);

/** Bars of the intro (before `loopFrom`), of the loop part and in total. Stingers (`loop: false`) have no loop. */
export function timeline(spec) {
  const bars = spec.form.map((s) => s.bars);
  const total = bars.reduce((a, b) => a + b, 0);
  const looping = spec.loop !== false;
  const from = Math.min(spec.loopFrom ?? 0, bars.length);
  const introBars = looping ? bars.slice(0, from).reduce((a, b) => a + b, 0) : 0;
  const loopBars = looping ? total - introBars : 0;
  return { looping, introBars, loopBars, totalBars: total, barSec: (60 / spec.bpm) * 4 };
}

/** Standard 32-bar form of the game's biome tracks (4/8/8/4/8 bars); `extra` layers join the 4-bar breakdown. */
export function standardForm(extra = []) {
  return [
    { bars: 4, layers: ['pad', 'bass'] },
    { bars: 8, layers: ['pad', 'bass', 'drums', 'arp'] },
    { bars: 8, layers: ['pad', 'bass', 'drums', 'arp', 'lead'] },
    { bars: 4, layers: ['pad', 'arp', ...extra] },
    { bars: 8, layers: ['pad', 'bass', 'drums', 'lead'] },
  ];
}

/** Largest absolute sample over all channels. */
export function peakOf(channels) {
  let peak = 0;
  for (const ch of channels) for (let i = 0; i < ch.length; i++) { const v = Math.abs(ch[i]); if (v > peak) peak = v; }
  return peak;
}

/** 16-bit PCM WAV (RIFF) from float channels; samples are clamped. Returns a Uint8Array. */
export function encodeWav16(channels, sampleRate) {
  const n = channels.length;
  const frames = channels[0].length;
  const dataBytes = frames * n * 2;
  const out = new Uint8Array(44 + dataBytes);
  const v = new DataView(out.buffer);
  const str = (o, s) => { for (let i = 0; i < s.length; i++) v.setUint8(o + i, s.charCodeAt(i)); };
  str(0, 'RIFF'); v.setUint32(4, 36 + dataBytes, true); str(8, 'WAVE');
  str(12, 'fmt '); v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, n, true);
  v.setUint32(24, sampleRate, true); v.setUint32(28, sampleRate * n * 2, true); v.setUint16(32, n * 2, true); v.setUint16(34, 16, true);
  str(36, 'data'); v.setUint32(40, dataBytes, true);
  let o = 44;
  for (let i = 0; i < frames; i++) {
    for (let c = 0; c < n; c++) {
      const s = Math.max(-1, Math.min(1, channels[c][i]));
      v.setInt16(o, s < 0 ? Math.round(s * 32768) : Math.round(s * 32767), true);
      o += 2;
    }
  }
  return out;
}

/**
 * Checks a track spec the way the sequencer needs it. Returns a list of German error messages (empty = valid).
 * `extra` may carry `presets` / `drumPatterns` of the spec itself.
 */
export function validateSpec(spec) {
  const errors = [];
  const presets = { ...PRESETS, ...(spec.presets || {}) };
  const drums = { ...DRUM_PATTERNS, ...(spec.drumPatterns || {}) };
  if (!(spec.bpm >= 30 && spec.bpm <= 240)) errors.push('BPM muss zwischen 30 und 240 liegen');
  if (!SCALES[spec.scale]) errors.push(`Unbekannte Tonleiter: ${spec.scale}`);
  if (!Number.isFinite(spec.root)) errors.push('Grundton (MIDI) fehlt');
  if (!Array.isArray(spec.progression) || spec.progression.length === 0) errors.push('Akkordfolge ist leer');
  if (!Array.isArray(spec.form) || spec.form.length === 0) errors.push('Form ist leer');
  const layers = spec.layers || {};
  for (const name of Object.keys(layers)) {
    const l = layers[name];
    if (!LAYER_NAMES.includes(name)) errors.push(`Unbekannte Schicht: ${name}`);
    if (name !== 'drums' && !presets[l.preset]) errors.push(`Schicht ${name}: Preset ${l.preset} unbekannt`);
    if (name === 'bass' && !BASS_PATTERNS[l.pattern]) errors.push(`Bass: Muster ${l.pattern} unbekannt`);
    if (name === 'arp' && !ARP_PATTERNS.includes(l.pattern)) errors.push(`Arp: Muster ${l.pattern} unbekannt`);
    if (name === 'drums') {
      if (!drums[l.pattern]) errors.push(`Schlagzeug: Muster ${l.pattern} unbekannt`);
      if (l.calmPattern && !drums[l.calmPattern]) errors.push(`Schlagzeug: Ruhe-Muster ${l.calmPattern} unbekannt`);
    }
  }
  for (const [i, s] of (spec.form || []).entries()) {
    if (!(s.bars >= 1)) errors.push(`Form ${i + 1}: Taktzahl fehlt`);
    for (const n of s.layers || []) if (!layers[n]) errors.push(`Form ${i + 1}: Schicht ${n} ist nicht definiert`);
  }
  return errors;
}
