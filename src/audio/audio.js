// Synthetisierter Klang: keine externen Dateien. Effekte, Regen und generative Musik pro Gebiet.
export class AudioEngine {
  constructor() { this.ctx = null; this.sfxVol = 0.6; this.musicVol = 0.35; this.muted = false; this.music = null; this.biome = null; }
  init() {
    if (this.ctx) { if (this.ctx.state === 'suspended') this.ctx.resume(); return; }
    try {
      const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
      this.ctx = new AC();
      this.master = this.ctx.createGain(); this.master.gain.value = 1; this.master.connect(this.ctx.destination);
      this.sfxBus = this.ctx.createGain(); this.sfxBus.gain.value = this.sfxVol; this.sfxBus.connect(this.master);
      this.musicBus = this.ctx.createGain(); this.musicBus.gain.value = this.musicVol; this.musicBus.connect(this.master);
      const len = this.ctx.sampleRate * 2; this.noiseBuf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
      const d = this.noiseBuf.getChannelData(0); for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    } catch (e) { this.ctx = null; }
  }
  setVolumes(sfx, music) { this.sfxVol = sfx; this.musicVol = music; if (this.ctx) { this.sfxBus.gain.value = sfx; this.musicBus.gain.value = music; } }
  setMuted(m) { this.muted = m; if (this.ctx) this.master.gain.value = m ? 0 : 1; }
  tone(freq, dur, { type = 'square', vol = 0.2, slide = 0, delay = 0, bus = null, attack = 0.005 } = {}) {
    if (!this.ctx || this.muted) return;
    const t = this.ctx.currentTime + delay, o = this.ctx.createOscillator(), g = this.ctx.createGain();
    o.type = type; o.frequency.setValueAtTime(freq, t); if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(20, freq + slide), t + dur);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + attack); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g); g.connect(bus || this.sfxBus); o.start(t); o.stop(t + dur + 0.05);
  }
  noise(dur, { vol = 0.2, freq = 1500, q = 0.7, type = 'bandpass', delay = 0, slide = 0, bus = null } = {}) {
    if (!this.ctx || this.muted) return;
    const t = this.ctx.currentTime + delay, s = this.ctx.createBufferSource(), f = this.ctx.createBiquadFilter(), g = this.ctx.createGain();
    s.buffer = this.noiseBuf; f.type = type; f.frequency.setValueAtTime(freq, t); if (slide) f.frequency.exponentialRampToValueAtTime(Math.max(40, freq + slide), t + dur); f.Q.value = q;
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    s.connect(f); f.connect(g); g.connect(bus || this.sfxBus); s.start(t, Math.random()); s.stop(t + dur + 0.05);
  }
  play(name, opt = {}) {
    if (!this.ctx) return;
    switch (name) {
      case 'hit': this.noise(0.12, { freq: 900, vol: 0.35, q: 0.9 }); this.tone(120, 0.12, { type: 'triangle', vol: 0.3, slide: -60 }); break;
      case 'crit': this.noise(0.2, { freq: 1400, vol: 0.45 }); this.tone(180, 0.2, { type: 'sawtooth', vol: 0.3, slide: -120 }); this.tone(900, 0.1, { vol: 0.15, delay: 0.02 }); break;
      case 'miss': this.noise(0.14, { freq: 3000, vol: 0.12, type: 'highpass', slide: -2000 }); break;
      case 'shot': this.noise(0.18, { freq: 2200, vol: 0.4, type: 'bandpass', slide: -1500 }); this.tone(90, 0.15, { type: 'square', vol: 0.25, slide: -50 }); break;
      case 'zap': this.noise(0.25, { freq: 4000, vol: 0.25, type: 'highpass' }); this.tone(1200, 0.22, { type: 'sawtooth', vol: 0.14, slide: -900 }); this.tone(60, 0.25, { type: 'square', vol: 0.12 }); break;
      case 'blast': this.noise(0.5, { freq: 500, vol: 0.5, type: 'lowpass', slide: -380 }); this.tone(70, 0.45, { type: 'sawtooth', vol: 0.4, slide: -50 }); break;
      case 'hurt': this.noise(0.18, { freq: 300, vol: 0.4, type: 'lowpass' }); this.tone(100, 0.2, { type: 'sawtooth', vol: 0.3, slide: -60 }); break;
      case 'death': this.noise(0.4, { freq: 800, vol: 0.4, type: 'lowpass', slide: -600 }); this.tone(220, 0.4, { type: 'sawtooth', vol: 0.2, slide: -190 }); break;
      case 'robotdeath': this.noise(0.5, { freq: 3000, vol: 0.3, type: 'bandpass', slide: -2600 }); this.tone(500, 0.5, { type: 'square', vol: 0.15, slide: -450 }); this.tone(90, 0.4, { type: 'sawtooth', vol: 0.3, slide: -50, delay: 0.1 }); break;
      case 'step': this.noise(0.05, { freq: 500 + Math.random() * 300, vol: 0.05, type: 'lowpass' }); break;
      case 'coin': this.tone(1318, 0.08, { type: 'square', vol: 0.12 }); this.tone(1760, 0.14, { type: 'square', vol: 0.12, delay: 0.07 }); break;
      case 'pickup': this.tone(660, 0.07, { type: 'triangle', vol: 0.2 }); this.tone(990, 0.1, { type: 'triangle', vol: 0.2, delay: 0.06 }); break;
      case 'equip': this.noise(0.1, { freq: 1800, vol: 0.2, type: 'highpass' }); this.tone(300, 0.08, { type: 'square', vol: 0.12 }); break;
      case 'drink': this.noise(0.25, { freq: 900, vol: 0.15, slide: 500 }); this.tone(400, 0.2, { type: 'sine', vol: 0.15, slide: 300 }); break;
      case 'click': this.tone(520, 0.04, { type: 'square', vol: 0.08 }); break;
      case 'deny': this.tone(160, 0.14, { type: 'square', vol: 0.15 }); this.tone(120, 0.18, { type: 'square', vol: 0.15, delay: 0.1 }); break;
      case 'stairs': this.noise(0.5, { freq: 600, vol: 0.2, type: 'lowpass', slide: -400 }); this.tone(200, 0.4, { type: 'triangle', vol: 0.15, slide: -100 }); break;
      case 'levelup': [523, 659, 784, 1046].forEach((f, i) => this.tone(f, 0.25, { type: 'square', vol: 0.15, delay: i * 0.09 })); break;
      case 'quest': this.tone(392, 0.12, { type: 'triangle', vol: 0.2 }); this.tone(587, 0.2, { type: 'triangle', vol: 0.2, delay: 0.1 }); break;
      case 'alert': this.tone(880, 0.06, { type: 'square', vol: 0.12 }); this.tone(1175, 0.1, { type: 'square', vol: 0.12, delay: 0.05 }); break;
      case 'victory': [392, 494, 587, 784, 988].forEach((f, i) => this.tone(f, 0.4, { type: 'triangle', vol: 0.2, delay: i * 0.12 })); break;
      case 'thunder': this.noise(1.6, { freq: 220, vol: 0.5, type: 'lowpass', slide: -150, delay: 0.25, bus: this.musicBus }); break;
      case 'skill': this.noise(0.18, { freq: 1200, vol: 0.2, type: 'bandpass', slide: 1500 }); this.tone(300, 0.15, { type: 'sawtooth', vol: 0.12, slide: 200 }); break;
    }
  }
  /** Generative Musik: dunkle Pads + sparsames Arpeggio. */
  startMusic(biome) {
    if (!this.ctx || this.biome === biome) return;
    this.biome = biome; this.stopMusic();
    const scales = { lager: [0, 3, 5, 7, 10], ruinen: [0, 2, 3, 7, 8], fabrik: [0, 1, 5, 6, 10], kern: [0, 2, 3, 6, 9] };
    const root = { lager: 110, ruinen: 98, fabrik: 87.3, kern: 82.4 }[biome] || 98;
    const sc = scales[biome] || scales.ruinen;
    const m = { stop: false, nodes: [] };
    const pad = () => {
      if (m.stop) return;
      const base = root * Math.pow(2, sc[Math.floor(Math.random() * sc.length)] / 12);
      for (const mul of [1, 1.5, 2]) {
        const o = this.ctx.createOscillator(), g = this.ctx.createGain(), f = this.ctx.createBiquadFilter();
        o.type = 'sawtooth'; o.frequency.value = base * mul; o.detune.value = (Math.random() - 0.5) * 14;
        f.type = 'lowpass'; f.frequency.value = 500; g.gain.value = 0.0001;
        const t = this.ctx.currentTime, dur = 7 + Math.random() * 3;
        g.gain.exponentialRampToValueAtTime(0.05 / mul, t + dur * 0.4); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
        o.connect(f); f.connect(g); g.connect(this.musicBus); o.start(t); o.stop(t + dur + 0.1);
      }
      m.t1 = setTimeout(pad, 5500 + Math.random() * 2000);
    };
    const arp = () => {
      if (m.stop) return;
      if (Math.random() < 0.55) { const n = root * 2 * Math.pow(2, sc[Math.floor(Math.random() * sc.length)] / 12); this.tone(n, 1.4, { type: 'sine', vol: 0.05, bus: this.musicBus, attack: 0.02 }); this.tone(n * 2, 1.0, { type: 'triangle', vol: 0.015, bus: this.musicBus, delay: 0.18 }); }
      m.t2 = setTimeout(arp, 1400 + Math.random() * 2200);
    };
    pad(); arp();
    if (biome === 'lager' || biome === 'ruinen') { // Regen-Rauschen
      const s = this.ctx.createBufferSource(), f = this.ctx.createBiquadFilter(), g = this.ctx.createGain();
      s.buffer = this.noiseBuf; s.loop = true; f.type = 'highpass'; f.frequency.value = 2400; g.gain.value = 0.035;
      s.connect(f); f.connect(g); g.connect(this.musicBus); s.start(); m.nodes.push(s);
    }
    if (biome === 'fabrik' || biome === 'kern') { // Maschinenbrummen
      const o = this.ctx.createOscillator(), g = this.ctx.createGain(); o.type = 'sawtooth'; o.frequency.value = biome === 'kern' ? 50 : 45; g.gain.value = 0.02;
      const lfo = this.ctx.createOscillator(), lg = this.ctx.createGain(); lfo.frequency.value = 0.4; lg.gain.value = 0.012; lfo.connect(lg); lg.connect(g.gain); lfo.start();
      const f = this.ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 160; o.connect(f); f.connect(g); g.connect(this.musicBus); o.start(); m.nodes.push(o, lfo);
    }
    this.music = m;
  }
  stopMusic() { const m = this.music; if (!m) return; m.stop = true; clearTimeout(m.t1); clearTimeout(m.t2); for (const n of m.nodes) try { n.stop(); } catch (e) { /* noop */ } this.music = null; this.biome = null; }
}
