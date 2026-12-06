// Hilfen des Audio-Bakes: PCM -> OGG (ffmpeg/libvorbis, bitgleich reproduzierbar), Rueckdekodierung, Pegel.
import { execFileSync } from 'node:child_process';
import crypto from 'node:crypto';

const GLOBAL_OPTS = ['-v', 'error', '-y', '-fflags', '+bitexact'];
const OUTPUT_OPTS = ['-fflags', '+bitexact', '-flags:a', '+bitexact', '-map_metadata', '-1'];

/**
 * Kodiert Mono-Float-Samples nach OGG/Vorbis.
 * @param {Float32Array} samples
 * @param {number} sampleRate
 * @param {number|string} quality libvorbis-Qualitaet (-1..10) oder Zielbitrate wie '20k' (ABR)
 * @returns {Buffer}
 */
export function encodeOgg(samples, sampleRate, quality) {
  const pcm = Buffer.from(samples.buffer, samples.byteOffset, samples.byteLength);
  return execFileSync('ffmpeg', [
    ...GLOBAL_OPTS, '-f', 'f32le', '-ar', String(sampleRate), '-ac', '1', '-i', 'pipe:0',
    ...OUTPUT_OPTS, '-c:a', 'libvorbis', ...(typeof quality === 'string' ? ['-b:a', quality] : ['-q:a', String(quality)]), '-f', 'ogg', 'pipe:1',
  ], { input: pcm, maxBuffer: 1 << 28 });
}

/** Dekodiert OGG zurueck zu Mono-Float (so hoert es die Engine, inklusive Kodier-Ueberschwingern). */
export function decodeOgg(ogg) {
  const raw = execFileSync('ffmpeg', ['-v', 'error', '-i', 'pipe:0', '-f', 'f32le', '-ac', '1', 'pipe:1'],
    { input: ogg, maxBuffer: 1 << 28 });
  const copy = Buffer.from(raw); // ausgerichteter Puffer
  return new Float32Array(copy.buffer, copy.byteOffset, copy.length / 4);
}

/** Float-Samples mit konstantem Faktor skaliert (neues Array). */
export function scaled(samples, factor) {
  if (factor === 1) return samples;
  const out = new Float32Array(samples.length);
  for (let i = 0; i < samples.length; i++) out[i] = samples[i] * factor;
  return out;
}

/** Spitze, Effektivwert und hoerbare Dauer (letztes Sample ueber 0,003, wie verify.mjs). */
export function levels(samples, sampleRate) {
  let peak = 0;
  let sum = 0;
  let last = 0;
  for (let i = 0; i < samples.length; i++) {
    const a = Math.abs(samples[i]);
    if (a > peak) peak = a;
    if (a > 0.003) last = i;
    sum += samples[i] * samples[i];
  }
  return { peak, rms: Math.sqrt(sum / Math.max(1, samples.length)), audible: last / sampleRate, duration: samples.length / sampleRate };
}

export const sha256 = (buf) => crypto.createHash('sha256').update(buf).digest('hex');

/** Auf vier Nachkommastellen runden, damit das Manifest stabil und lesbar bleibt. */
export const r4 = (x) => Math.round(x * 1e4) / 1e4;

/** Base64 (Float32 little endian) -> Float32Array. */
export function fromBase64(b64) {
  const buf = Buffer.from(b64, 'base64');
  const ab = new ArrayBuffer(buf.length);
  new Uint8Array(ab).set(buf);
  return new Float32Array(ab);
}

/** Obergrenze fuer die Spitze der zurueckdekodierten Dateien (Vorbis schwingt hart gesaettigte Signale ueber). */
export const PEAK_LIMIT = 0.98;

/**
 * Kodiert so, dass die dekodierte Spitze unter `limit` bleibt: ist sie nach dem Dekodieren zu hoch, wird die Quelle
 * um den Ueberschuss abgesenkt und neu kodiert (hoechstens fuenf Durchlaeufe).
 * @returns {{ogg: Buffer, decoded: Float32Array, scale: number}}
 */
export function encodeLimited(samples, sampleRate, quality, limit = PEAK_LIMIT, startScale = 1) {
  let scale = startScale;
  for (let pass = 0; ; pass++) {
    const ogg = encodeOgg(scaled(samples, scale), sampleRate, quality);
    const decoded = decodeOgg(ogg);
    const { peak } = levels(decoded, sampleRate);
    if (peak <= limit || pass >= 4) return { ogg, decoded, scale: r6(scale) };
    scale *= (limit * 0.99) / peak;
  }
}

const r6 = (x) => Math.round(x * 1e6) / 1e6;
