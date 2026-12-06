// German announcer ("EVA"-style). Uses the browser's speech synthesis when a German voice
// exists, otherwise a synthesised robotic chirp on the voice bus. Lines have priorities:
// important lines interrupt minor ones, and the same line is rate-limited.

import { SampleBuffer, createRng } from './dsp.js';
import { toAudioBuffer } from './buffers.js';

/** Priority: 0 chatter, 1 info, 2 important, 3 critical. cooldown in seconds. */
export const VOICE_LINES = Object.freeze({
  construction_complete: { text: 'Bau abgeschlossen', priority: 2 },
  unit_ready: { text: 'Einheit bereit', priority: 1 },
  unit_lost: { text: 'Einheit verloren', priority: 1, cooldown: 6 },
  building_lost: { text: 'Gebäude verloren', priority: 2, cooldown: 5 },
  base_under_attack: { text: 'Basis wird angegriffen', priority: 3, cooldown: 15 },
  harvester_under_attack: { text: 'Erntefahrzeug wird angegriffen', priority: 2, cooldown: 15 },
  low_power: { text: 'Energie niedrig', priority: 2, cooldown: 20 },
  silos_needed: { text: 'Silos benötigt', priority: 2, cooldown: 20 },
  insufficient_funds: { text: 'Nicht genug Credits', priority: 1, cooldown: 5 },
  cannot_place: { text: 'Bau hier nicht möglich', priority: 1, cooldown: 2 },
  building: { text: 'Baue', priority: 0, cooldown: 1.5 },
  training: { text: 'Bilde aus', priority: 0, cooldown: 1.5 },
  on_hold: { text: 'Angehalten', priority: 1, cooldown: 1.5 },
  cancelled: { text: 'Abgebrochen', priority: 1, cooldown: 1.5 },
  mission_accomplished: { text: 'Mission erfüllt', priority: 3, cooldown: 10 },
  mission_failed: { text: 'Mission gescheitert', priority: 3, cooldown: 10 },
  reinforcements: { text: 'Verstärkung eingetroffen', priority: 2, cooldown: 8 },
  landing: { text: 'Landung eingeleitet', priority: 2, cooldown: 8 },
  enemy_structure_destroyed: { text: 'Feindliches Gebäude zerstört', priority: 1, cooldown: 8 },
  building_captured: { text: 'Gebäude erobert', priority: 2, cooldown: 4 },
  beast_sighted: { text: 'Warnung: Lebensform entdeckt', priority: 3, cooldown: 30 },
  select: { text: ['Bereit', 'Zu Befehl', 'Kommandant?'], priority: 0, cooldown: 2.5 },
  ack: { text: ['Bestätigt', 'Wird erledigt', 'Unterwegs'], priority: 0, cooldown: 2.5 },
});

export const VOICE_KEYS = Object.freeze(Object.keys(VOICE_LINES));

const DEFAULT_COOLDOWN = 4;
const PENDING_MAX_AGE = 4;

// ---------------------------------------------------------------------------- backends

/** Browser speech synthesis. Only "ready" when a German voice is installed. */
export class WebSpeechBackend {
  constructor(synth, Utterance) {
    this._synth = synth;
    this._Utterance = Utterance;
    this._voice = null;
  }

  get ready() { return !!this._pickVoice(); }

  _pickVoice() {
    if (this._voice || !this._synth) return this._voice;
    const voices = this._synth.getVoices?.() || [];
    const german = voices.filter((v) => /^de(-|_|$)/i.test(v.lang || ''));
    this._voice = german.find((v) => /google|neural|online/i.test(v.name)) || german[0] || null;
    return this._voice;
  }

  speak(text, { volume = 1, onEnd }) {
    let done = false;
    const finish = () => { if (!done) { done = true; clearTimeout(safety); onEnd(); } };
    const u = new this._Utterance(text);
    u.lang = 'de-DE';
    u.voice = this._pickVoice();
    u.rate = 1.08;
    u.pitch = 0.72;
    u.volume = volume;
    u.onend = finish;
    u.onerror = finish;
    // Some engines never fire onend – never let the announcer get stuck.
    const safety = setTimeout(finish, 1200 + text.length * 110);
    this._synth.speak(u);
  }

  cancel() { this._synth.cancel(); }
}

const FORMANTS = Object.freeze({
  a: [800, 1250], e: [480, 1900], i: [300, 2300], o: [480, 880], u: [340, 800],
  ä: [660, 1700], ö: [430, 1500], ü: [300, 1700], y: [300, 2200],
});

/** Render a robotic "talking computer" chirp whose syllables follow the vowels of `text`. */
export function renderChirp(text, sampleRate = 22050) {
  const groups = text.toLowerCase().match(/[aeiouäöüy]+/g) || ['a'];
  const syll = 0.085;
  const gap = 0.022;
  const lead = 0.07;
  const out = new SampleBuffer(sampleRate, lead * 2 + groups.length * (syll + gap) + 0.1);
  const rng = createRng(text.length * 7919 + groups.length);
  out.tone({ dur: 0.05, freq: 1250, wave: 'sine', amp: (t) => 0.35 * Math.exp(-t / 0.02) });

  groups.forEach((g, i) => {
    const [f1, f2] = FORMANTS[g[0]] || FORMANTS.a;
    const last = i === groups.length - 1;
    const f0 = 120 + rng() * 35 - (last ? 25 : 0);
    const env = (t, p) => Math.sin(Math.PI * p) ** 0.6;
    for (const [formant, gain] of [[f1, 1], [f2, 0.55]]) {
      const s = new SampleBuffer(sampleRate, syll);
      s.tone({ dur: syll, freq: (t, p) => f0 * (1 - 0.15 * p), wave: 'saw', amp: env });
      s.filter('bp', formant, 6);
      out.mix(s, lead + i * (syll + gap), gain);
    }
  });
  return out.crush(6, 2).fade(0.002, 0.03).normalize(0.8);
}

/** Fallback backend: plays rendered chirps on the engine's voice bus. */
export class ChirpBackend {
  constructor(engine) {
    this._engine = engine;
    this._source = null;
    this._cache = new Map();
  }

  get ready() { return !!this._engine.ctx; }

  speak(text, { onEnd }) {
    const ctx = this._engine.ctx;
    if (!ctx) { onEnd(); return; }
    let buffer = this._cache.get(text);
    if (!buffer) { buffer = toAudioBuffer(ctx, renderChirp(text)); this._cache.set(text, buffer); }
    const src = ctx.createBufferSource();
    src.buffer = buffer;
    src.connect(this._engine.bus('voice'));
    src.onended = () => { if (this._source === src) this._source = null; onEnd(); };
    this._source = src;
    src.start();
  }

  cancel() {
    if (this._source) { try { this._source.stop(); } catch { /* not started */ } }
  }
}

// ---------------------------------------------------------------------------- announcer

export class VoiceAnnouncer {
  /**
   * @param {object} deps
   * @param {{ready:boolean, speak:Function, cancel:Function}[]} deps.backends in order of preference
   * @param {() => number} deps.now          clock in seconds
   * @param {() => number} [deps.volume]     linear voice volume (for speech synthesis)
   * @param {() => void} [deps.onSpeakStart] e.g. duck the music
   * @param {() => void} [deps.onSpeakEnd]
   * @param {() => number} [deps.random]
   * @param {Record<string, object>} [deps.lines]
   * @param {(line:{key:string,text:string,priority:number}) => void} [deps.onLine] subtitle hook; fires for every
   *        line that passes the cooldown, also while speech is disabled
   */
  constructor({ backends, now, volume = () => 1, onSpeakStart = () => {}, onSpeakEnd = () => {}, random = Math.random, lines = VOICE_LINES, onLine = () => {} }) {
    this._onLine = onLine;
    this._backends = backends;
    this._now = now;
    this._volume = volume;
    this._onStart = onSpeakStart;
    this._onEnd = onSpeakEnd;
    this._random = random;
    this._lines = lines;
    this._enabled = true;
    this._lastSaid = new Map();
    this._current = null; // { key, priority, token, backend }
    this._pending = null; // { key, at }
    this._token = 0;
  }

  get enabled() { return this._enabled; }
  get speaking() { return this._current !== null; }

  setEnabled(enabled) {
    this._enabled = !!enabled;
    if (!this._enabled) { this._pending = null; this._interrupt(); }
  }

  /**
   * Announce a line by key.
   * @returns {boolean} whether the line was spoken or queued
   */
  say(key) {
    const line = this._lines[key];
    if (!line) return false;
    const t = this._now();
    if (t - (this._lastSaid.get(key) ?? -Infinity) < (line.cooldown ?? DEFAULT_COOLDOWN)) return false;
    if (!this._enabled) {
      this._lastSaid.set(key, t);
      this._onLine({ key, text: this._pickText(line), priority: line.priority });
      return false;
    }

    if (this._current) {
      if (line.priority > this._current.priority) {
        this._interrupt();
      } else if (line.priority >= 1) {
        const pendingLine = this._pending && this._lines[this._pending.key];
        if (!pendingLine || line.priority >= pendingLine.priority) this._pending = { key, at: t };
        this._lastSaid.set(key, t);
        this._onLine({ key, text: this._pickText(line), priority: line.priority });
        return true;
      } else {
        return false;
      }
    }
    return this._speak(key, t);
  }

  _speak(key, t, alreadyAnnounced = false) {
    const line = this._lines[key];
    const backend = this._backends.find((b) => b.ready);
    if (!backend) return false;
    const text = this._pickText(line);
    const token = ++this._token;
    this._current = { key, priority: line.priority, token, backend };
    this._lastSaid.set(key, t);
    this._onStart();
    if (!alreadyAnnounced) this._onLine({ key, text, priority: line.priority });
    backend.speak(text, { volume: this._volume(), onEnd: () => this._finished(token) });
    return true;
  }

  _pickText(line) {
    const variants = Array.isArray(line.text) ? line.text : [line.text];
    return variants[Math.floor(this._random() * variants.length)];
  }

  _interrupt() {
    if (!this._current) return;
    const { backend } = this._current;
    this._current = null;
    this._token++;
    backend.cancel();
    this._onEnd();
  }

  _finished(token) {
    if (!this._current || this._current.token !== token) return;
    this._current = null;
    this._onEnd();
    const pending = this._pending;
    this._pending = null;
    if (pending && this._enabled && this._now() - pending.at < PENDING_MAX_AGE) this._speak(pending.key, this._now(), true);
  }
}
