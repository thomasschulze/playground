// Browser-Seite des Audio-Bakes (laeuft in headless Chromium, geladen ueber audio.mjs).
// Importiert den Sequencer des JS-Spiels direkt und rendert einzelne Stems per OfflineAudioContext.
// Keine Kopien des Spielcodes: TrackPlayer/TRACKS kommen aus stellar-dominion-js/src/audio.

// ---------------------------------------------------------------- Determinismus
// Chromium summiert mehrere Verbindungen in einen Knoteneingang in der Reihenfolge eines Hash-Sets (Zeigeradressen):
// bei drei oder mehr Quellen unterscheiden sich die Float-Ergebnisse von Lauf zu Lauf um ein ULP, und der
// Vorbis-Encoder macht daraus verschiedene Bytes. Jede weitere Verbindung in denselben Knoten laeuft deshalb ueber
// einen Zwei-Eingaenge-Addierer (a+b ist exakt kommutativ). Das aendert den Klang nicht, nur die Summationsreihenfolge.
const nativeConnect = AudioNode.prototype.connect;
const nativeDisconnect = AudioNode.prototype.disconnect;
const fanIn = new WeakMap(); // Ziel -> Knoten, der gerade in das Ziel speist
AudioNode.prototype.connect = function connect(dest, output, input) {
  if (!(dest instanceof AudioNode) || output || input) return nativeConnect.apply(this, arguments);
  const tail = fanIn.get(dest);
  if (!tail) {
    fanIn.set(dest, this);
    return nativeConnect.call(this, dest);
  }
  const adder = new GainNode(dest.context);
  nativeDisconnect.call(tail, dest);
  nativeConnect.call(tail, adder);
  nativeConnect.call(this, adder);
  nativeConnect.call(adder, dest);
  fanIn.set(dest, adder);
  return dest;
};

import { TRACKS } from '/stellar-dominion-js/src/audio/music-tracks.js';
import { TrackPlayer } from '/stellar-dominion-js/src/audio/sequencer.js';

/** Float32Array -> Base64 (Rohbytes, little endian). */
function toBase64(f32) {
  const bytes = new Uint8Array(f32.buffer, f32.byteOffset, f32.byteLength);
  let out = '';
  for (let i = 0; i < bytes.length; i += 0x8000) out += String.fromCharCode.apply(null, bytes.subarray(i, i + 0x8000));
  return btoa(out);
}

/** Zeitraster eines Tracks: Takt-Dauer, Einleitung, Schleifenlaenge (Takte). */
export function timeline(key) {
  const spec = TRACKS[key];
  const barSec = (60 / spec.bpm) * 4;
  const looping = spec.loop !== false;
  const total = spec.form.reduce((n, s) => n + s.bars, 0);
  const introBars = looping ? spec.form.slice(0, spec.loopFrom ?? 0).reduce((n, s) => n + s.bars, 0) : 0;
  return { barSec, looping, introBars, loopBars: total - introBars, totalBars: total, progressionLength: spec.progression.length };
}

/**
 * Rendert einen Stem eines Tracks.
 * Schleifen: Einleitung + zwei Durchlaeufe, ausgegeben wird der zweite Durchlauf. Er enthaelt damit die
 * Nachklaenge (Echo, Pad-Release) des ersten Durchlaufs am Anfang, die Schleife schliesst nahtlos.
 * Einmalige Stinger: gesamte Form plus kurzer Nachklang.
 * @param {{key:string, layers:string[], intensity:number, seed:number, sampleRate:number}} o
 */
export async function renderStem({ key, layers, intensity, seed, sampleRate }) {
  const base = TRACKS[key];
  const spec = { ...base, layers: Object.fromEntries(layers.map((n) => [n, base.layers[n]])) };
  const t = timeline(key);
  const bars = t.looping ? t.introBars + 2 * t.loopBars : t.totalBars;
  const seconds = bars * t.barSec + (t.looping ? 0 : 0.25);
  const frames = Math.ceil(seconds * sampleRate);
  const ctx = new OfflineAudioContext(1, frames, sampleRate);
  const player = new TrackPlayer(ctx, ctx.destination, spec, { seed, intensity });
  player.start(0, 0.01);
  player.scheduleUntil(bars * t.barSec - 1e-6);
  const rendered = await ctx.startRendering();
  const all = rendered.getChannelData(0);
  let from = 0;
  let length = frames;
  if (t.looping) {
    from = Math.round((t.introBars + t.loopBars) * t.barSec * sampleRate);
    length = Math.round(t.loopBars * t.barSec * sampleRate);
  }
  return { sampleRate, frames: length, data: toBase64(all.slice(from, from + length)) };
}
