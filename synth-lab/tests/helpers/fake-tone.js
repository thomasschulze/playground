// A just-enough stand-in for Tone.js: records the graph that gets built and the calls that get made, without Web Audio.

export function createFakeTone() {
  const nodes = [];
  const transport = {
    bpm: { value: 120 }, scheduled: [], started: false, cleared: [], stopped: 0, stopTimes: [],
    scheduleRepeat(callback, interval) { this.scheduled.push({ callback, interval }); return this.scheduled.length; },
    start() { this.started = true; }, stop(time) { this.stopped++; this.stopTimes.push(time); this.started = false; }, clear(id) { this.cleared.push(id); },
  };
  const param = (value = 0) => ({ value, ramps: [], rampTo(v, seconds) { this.value = v; this.ramps.push([v, seconds]); } });

  class FakeNode {
    constructor(kind, options = {}) {
      this.kind = kind; this.options = options; this.connections = []; this.setCalls = []; this.disposed = false;
      nodes.push(this);
    }
    connect(node) { this.connections.push(node); return node; }
    chain(...rest) { let current = this; for (const node of rest) current = current.connect(node); return this; }
    fan(...rest) { for (const node of rest) this.connect(node); return this; }
    set(options) { this.setCalls.push(options); return this; }
    dispose() { this.disposed = true; return this; }
  }
  const simple = (kind, build = () => ({})) => class extends FakeNode {
    constructor(...args) { super(kind, args[0]); this.args = args; Object.assign(this, build(...args)); }
  };

  class MonoSynth extends FakeNode {
    constructor(options) {
      super('MonoSynth', options);
      this.portamento = options.portamento ?? 0;
      this.filterEnvelope = { octaves: options.filterEnvelope?.octaves ?? 0 };
      this.calls = [];
    }
    triggerAttackRelease(note, duration, time, velocity) {
      this.calls.push({ call: 'attackRelease', note, duration, time, velocity, portamento: this.portamento, octaves: this.filterEnvelope.octaves });
    }
    setNote(note, time) { this.calls.push({ call: 'setNote', note, time, portamento: this.portamento }); }
    triggerRelease(time) { this.calls.push({ call: 'release', time }); }
  }
  class Reverb extends FakeNode {
    constructor(options) {
      super('Reverb', options);
      this.generations = [];
      this._decay = options.decay; this._preDelay = options.preDelay;
    }
    get decay() { return this._decay; }
    set decay(v) { this._decay = v; this.generations.push(['decay', v]); }
    get preDelay() { return this._preDelay; }
    set preDelay(v) { this._preDelay = v; this.generations.push(['preDelay', v]); }
  }

  const tone = {
    nodes, transport, startCalls: 0,
    MonoSynth, Reverb,
    Vibrato: simple('Vibrato'),
    Distortion: simple('Distortion'),
    Gain: simple('Gain', (value) => ({ gain: param(value) })),
    Volume: simple('Volume', (value) => ({ volume: param(value) })),
    Panner: simple('Panner', (value) => ({ pan: param(value) })),
    FeedbackDelay: simple('FeedbackDelay', (o) => ({ delayTime: param(o.delayTime), feedback: param(o.feedback) })),
    Filter: simple('Filter', (frequency) => ({ frequency: param(frequency) })),
    Limiter: simple('Limiter'),
    WaveShaper: simple('WaveShaper'),
    Meter: simple('Meter', () => ({ getValue: () => 0.25 })),
    getDestination: () => ({ kind: 'destination' }),
    getTransport: () => transport,
    /** The display clock: runs a callback at once, or never (`tone.drawRuns = false`: a hidden tab, whose animation frames pause). */
    drawRuns: true,
    getDraw() { return { schedule: (fn) => { if (tone.drawRuns) fn(); } }; },
    now: () => 0,
    async start() { this.startCalls++; },
  };
  return tone;
}

/** Nodes of one kind, in creation order. */
export const nodesOf = (tone, kind) => tone.nodes.filter((n) => n.kind === kind);
