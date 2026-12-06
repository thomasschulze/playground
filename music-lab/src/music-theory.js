// Pure music theory helpers: scales, chords and generative phrases.
// Everything here is deterministic given an RNG and has no Web Audio dependency.

export const SCALES = Object.freeze({
  ionian: [0, 2, 4, 5, 7, 9, 11],
  lydian: [0, 2, 4, 6, 7, 9, 11],
  dorian: [0, 2, 3, 5, 7, 9, 10],
  aeolian: [0, 2, 3, 5, 7, 8, 10],
  phrygian: [0, 1, 3, 5, 7, 8, 10],
  phrygianDominant: [0, 1, 4, 5, 7, 8, 10],
  harmonicMinor: [0, 2, 3, 5, 7, 8, 11],
  locrian: [0, 1, 3, 5, 6, 8, 10],
  wholeTone: [0, 2, 4, 6, 8, 10],
  pentaMinor: [0, 3, 5, 7, 10],
});

export const STEPS_PER_BAR = 16;

/** Scale degree (may be negative or exceed the scale length) → MIDI note. */
export function degreeToMidi(root, scale, degree) {
  const n = scale.length;
  const octave = Math.floor(degree / n);
  const idx = ((degree % n) + n) % n;
  return root + octave * 12 + scale[idx];
}

/** Stacked-thirds chord on a scale degree, as scale degrees. */
export function chordDegrees(degree, size = 3) {
  return Array.from({ length: size }, (_, i) => degree + i * 2);
}

/** Parse a 16-step pattern string ('x' hit, 'X' accent, anything else rest). */
export function parsePattern(pattern) {
  const hits = [];
  for (let i = 0; i < pattern.length; i++) {
    const c = pattern[i];
    if (c === 'x' || c === 'X') hits.push({ step: i, accent: c === 'X' });
  }
  return hits;
}

/** Bass line rhythms: [step, lengthInSteps, octaveOffset]. */
export const BASS_PATTERNS = Object.freeze({
  whole: [[0, 16, 0]],
  half: [[0, 8, 0], [8, 8, 0]],
  eighths: Array.from({ length: 8 }, (_, i) => [i * 2, 2, 0]),
  octaves: Array.from({ length: 8 }, (_, i) => [i * 2, 2, i % 2 ? 1 : 0]),
  pulse16: Array.from({ length: 16 }, (_, i) => [i, 1, 0]),
  offbeat: [[2, 2, 0], [6, 2, 0], [10, 2, 0], [14, 2, 0]],
  gallop: [[0, 2, 0], [3, 1, 0], [4, 2, 0], [8, 2, 0], [11, 1, 0], [12, 2, 0]],
  syncopated: [[0, 3, 0], [3, 3, 0], [6, 2, 1], [10, 3, 0], [13, 3, 0]],
});

/**
 * Arpeggio: list of { step, len, degreeOffset } for one bar over a chord.
 * degreeOffset indexes into the chord tones extended over two octaves.
 */
export function arpeggioBar(pattern, rng) {
  const tones = [0, 1, 2, 3, 4, 5]; // chord tone indices (two octaves of a triad)
  const notes = [];
  const push = (step, len, idx) => notes.push({ step, len, toneIndex: idx });
  switch (pattern) {
    case 'up16': for (let i = 0; i < 16; i++) push(i, 1, tones[i % 4]); break;
    case 'updown16': {
      const seq = [0, 1, 2, 3, 4, 3, 2, 1];
      for (let i = 0; i < 16; i++) push(i, 1, seq[i % seq.length]);
      break;
    }
    case 'up8': for (let i = 0; i < 8; i++) push(i * 2, 2, tones[i % 3]); break;
    case 'broken8': {
      const seq = [0, 2, 1, 3, 2, 4, 3, 5];
      for (let i = 0; i < 8; i++) push(i * 2, 2, seq[i]);
      break;
    }
    case 'random8': for (let i = 0; i < 8; i++) push(i * 2, 2, Math.floor(rng() * 5)); break;
    case 'sparse': for (const s of [0, 3, 6, 10, 12]) push(s, 2, Math.floor(rng() * 5)); break;
    default: break;
  }
  return notes;
}

/**
 * Generate a melodic phrase over `chords` (one chord degree per bar).
 * @returns {{step:number, len:number, degree:number}[]} steps are absolute within the phrase
 */
export function generatePhrase(rng, chords, { density = 0.5, low = 0, high = 9 } = {}) {
  const notes = [];
  let degree = Math.round((low + high) / 2);
  const totalSteps = chords.length * STEPS_PER_BAR;
  let step = 0;
  while (step < totalSteps) {
    const inBar = step % STEPS_PER_BAR;
    const strong = inBar % 4 === 0;
    const play = rng() < (strong ? density + 0.35 : density * 0.6);
    const len = [2, 2, 3, 4, 4, 6][Math.floor(rng() * 6)];
    if (play) {
      const chord = chords[Math.floor(step / STEPS_PER_BAR)];
      if (inBar === 0 || (strong && rng() < 0.5)) {
        // land on a chord tone near the current pitch
        const options = chordDegrees(chord).flatMap((d) => [d - 7, d, d + 7]).filter((d) => d >= low && d <= high);
        options.sort((a, b) => Math.abs(a - degree) - Math.abs(b - degree));
        degree = options[0] ?? degree;
      } else {
        degree += [-2, -1, -1, 1, 1, 2, 3, -3][Math.floor(rng() * 8)];
        degree = Math.min(high, Math.max(low, degree));
      }
      notes.push({ step, len: Math.min(len, totalSteps - step), degree });
    }
    step += play ? len : 2;
  }
  return notes;
}

/** Vary an existing phrase: keep the first half, regenerate the second. */
export function varyPhrase(rng, phrase, chords, opts) {
  const half = (chords.length * STEPS_PER_BAR) / 2;
  const kept = phrase.filter((n) => n.step < half);
  const fresh = generatePhrase(rng, chords.slice(chords.length / 2), opts).map((n) => ({ ...n, step: n.step + half }));
  return kept.concat(fresh);
}
