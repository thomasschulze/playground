// Browser-Einstieg für tools/godot/bake_audio.mjs: rendert SFX und Musikbausteine mit OfflineAudioContext.
// Nutzt die echte AudioEngine (src/audio/audio.js) für alle Effekte, damit der Klang identisch bleibt.
import { AudioEngine } from '../../src/audio/audio.js';

// Deterministischer Zufall: Math.random wird pro Rendervorgang aus dem Namen geseedet.
function seeded(name) {
  let h = 2166136261 >>> 0;
  for (const ch of name) h = Math.imul(h ^ ch.charCodeAt(0), 16777619) >>> 0;
  let s = h || 1;
  Math.random = () => {
    s = (s + 0x6D2B79F5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function engine(rate, seconds, name) {
  seeded(name);
  const e = new AudioEngine();
  const ctx = new OfflineAudioContext(1, Math.ceil(rate * seconds), rate);
  e.ctx = ctx;
  e.master = ctx.createGain(); e.master.connect(ctx.destination);
  e.sfxBus = ctx.createGain(); e.sfxBus.connect(e.master);
  e.musicBus = ctx.createGain(); e.musicBus.connect(e.master);
  const len = rate * 2; e.noiseBuf = ctx.createBuffer(1, len, rate);
  const d = e.noiseBuf.getChannelData(0); for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
  return e;
}

/** PCM16 als Base64. trim = hinten Stille abschneiden (Schwelle ~ -80 dB). */
function encode(buf, trim) {
  const d = buf.getChannelData(0);
  let n = d.length;
  if (trim) { while (n > 1 && Math.abs(d[n - 1]) < 1e-4) n--; n = Math.min(d.length, n + Math.round(buf.sampleRate * 0.03)); }
  const out = new Uint8Array(n * 2), dv = new DataView(out.buffer);
  for (let i = 0; i < n; i++) dv.setInt16(i * 2, Math.round(Math.max(-1, Math.min(1, d[i])) * 32767), true);
  let bin = ''; for (let i = 0; i < out.length; i += 0x8000) bin += String.fromCharCode.apply(null, out.subarray(i, i + 0x8000));
  return { rate: buf.sampleRate, frames: n, b64: btoa(bin) };
}

const SFX = ['hit', 'crit', 'miss', 'shot', 'zap', 'blast', 'hurt', 'death', 'robotdeath', 'coin', 'pickup', 'equip', 'drink', 'click', 'deny', 'stairs', 'levelup', 'quest', 'alert', 'victory', 'thunder', 'skill'];
const SCALES = { lager: [0, 3, 5, 7, 10], ruinen: [0, 2, 3, 7, 8], fabrik: [0, 1, 5, 6, 10], kern: [0, 2, 3, 6, 9] };
const ROOT = { lager: 110, ruinen: 98, fabrik: 87.3, kern: 82.4 };
const PAD_RATE = 11025; // Pads/Brummen sind tiefpassgefiltert (500/160 Hz): niedrige Rate genügt und spart Platz
const PAD_SECONDS = 8.6, ARP_SECONDS = 1.7, LOOP_SECONDS = { rain: 4, hum_fabrik: 5, hum_kern: 5 };

window.bakeAudio = async () => {
  const res = { sfx: {}, music: {}, manifest: { sfxRate: 44100, musicRate: 22050, padRate: 11025, steps: 3, biomes: {}, loops: {}, padSeconds: PAD_SECONDS, arpSeconds: ARP_SECONDS } };

  for (const name of SFX) {
    const e = engine(44100, name === 'thunder' ? 2.4 : 1.2, 'sfx:' + name);
    e.play(name);
    res.sfx[name] = encode(await e.ctx.startRendering(), true);
  }
  for (let i = 0; i < 3; i++) {
    const e = engine(44100, 0.2, 'sfx:step' + i);
    e.play('step');
    res.sfx['step_' + i] = encode(await e.ctx.startRendering(), true);
  }

  // Musik: je Biom und Skalenstufe ein Pad-Akkord (3 Sägezahn-Oszillatoren + Tiefpass, wie startMusic) und ein Arpeggio-Ton.
  const rate = 22050;
  for (const [biome, sc] of Object.entries(SCALES)) {
    const info = { root: ROOT[biome], scale: sc, pads: [], arps: [], ambience: null };
    sc.forEach((semi, idx) => {
      info.pads.push(`pad_${biome}_${idx}`); info.arps.push(`arp_${biome}_${idx}`);
    });
    res.manifest.biomes[biome] = info;
    for (let idx = 0; idx < sc.length; idx++) {
      // Pad
      let e = engine(PAD_RATE, PAD_SECONDS + 0.2, `pad:${biome}:${idx}`);
      const base = ROOT[biome] * Math.pow(2, sc[idx] / 12);
      for (const mul of [1, 1.5, 2]) {
        const o = e.ctx.createOscillator(), g = e.ctx.createGain(), f = e.ctx.createBiquadFilter();
        o.type = 'sawtooth'; o.frequency.value = base * mul; o.detune.value = (Math.random() - 0.5) * 14;
        f.type = 'lowpass'; f.frequency.value = 500; g.gain.value = 0.0001;
        const dur = PAD_SECONDS;
        g.gain.exponentialRampToValueAtTime(0.05 / mul, dur * 0.4); g.gain.exponentialRampToValueAtTime(0.0001, dur);
        o.connect(f); f.connect(g); g.connect(e.musicBus); o.start(0); o.stop(dur + 0.1);
      }
      res.music[`pad_${biome}_${idx}`] = encode(await e.ctx.startRendering(), false);
      // Arpeggio-Ton
      e = engine(rate, ARP_SECONDS, `arp:${biome}:${idx}`);
      const n = ROOT[biome] * 2 * Math.pow(2, sc[idx] / 12);
      e.tone(n, 1.4, { type: 'sine', vol: 0.05, bus: e.musicBus, attack: 0.02 });
      e.tone(n * 2, 1.0, { type: 'triangle', vol: 0.015, bus: e.musicBus, delay: 0.18 });
      res.music[`arp_${biome}_${idx}`] = encode(await e.ctx.startRendering(), false);
    }
  }
  // Ambience-Schleifen
  { // Regen: gefiltertes Rauschen
    const e = engine(rate, LOOP_SECONDS.rain, 'loop:rain');
    const s = e.ctx.createBufferSource(), f = e.ctx.createBiquadFilter(), g = e.ctx.createGain();
    s.buffer = e.noiseBuf; s.loop = true; f.type = 'highpass'; f.frequency.value = 2400; g.gain.value = 0.035;
    s.connect(f); f.connect(g); g.connect(e.musicBus); s.start();
    res.music.rain = encode(await e.ctx.startRendering(), false);
  }
  for (const biome of ['fabrik', 'kern']) { // Maschinenbrummen mit langsamem LFO (ganzzahlige Perioden → nahtlos)
    const e = engine(PAD_RATE, LOOP_SECONDS['hum_' + biome], 'loop:hum_' + biome);
    const o = e.ctx.createOscillator(), g = e.ctx.createGain(); o.type = 'sawtooth'; o.frequency.value = biome === 'kern' ? 50 : 45; g.gain.value = 0.02;
    const lfo = e.ctx.createOscillator(), lg = e.ctx.createGain(); lfo.frequency.value = 0.4; lg.gain.value = 0.012; lfo.connect(lg); lg.connect(g.gain); lfo.start();
    const f = e.ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 160; o.connect(f); f.connect(g); g.connect(e.musicBus); o.start();
    res.music['hum_' + biome] = encode(await e.ctx.startRendering(), false);
  }
  res.manifest.biomes.lager.ambience = 'rain'; res.manifest.biomes.ruinen.ambience = 'rain';
  res.manifest.biomes.fabrik.ambience = 'hum_fabrik'; res.manifest.biomes.kern.ambience = 'hum_kern';
  res.manifest.loops = { rain: true, hum_fabrik: true, hum_kern: true };
  res.manifest.sfx = Object.keys(res.sfx);
  return res;
};
