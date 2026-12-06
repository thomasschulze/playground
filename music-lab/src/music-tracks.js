// Music track definitions – pure data consumed by the sequencer.
//
// A track: tempo, key (root MIDI + scale), chord progression (scale degrees, one per bar),
// layer setups (bass / pad / arp / lead / drums) and a form (sections listing active layers).
// Layers may carry `minIntensity`: they only play when the music intensity reaches that level
// (used for the in-game "battle" layer). Drums may define a `calmPattern` for low intensity.
// `level` (optional) balances the loudness of a track against the others (default 0.5).

/** 16-step drum patterns per drum voice ('x' hit, 'X' accent). */
export const DRUM_PATTERNS = Object.freeze({
  march:      { kick: 'x.......x.......', snare: '....x.......x.xx', hat: '..x...x...x...x.' },
  ambient:    { kick: 'x...............', rim: '....x.......x...', shaker: '..x...x...x...x.' },
  halftime:   { kick: 'x.........x.....', snare: '........x.......', hat: 'x.x.x.x.x.x.x.x.' },
  tribal:     { kick: 'x..x..x...x..x..', tom: '..x...x.x.....x.', shaker: 'x.xxx.xxx.xxx.xx', snare: '............x...' },
  tribalCalm: { kick: 'x.......x.......', tom: '..x.......x.....', shaker: 'x.x.x.x.x.x.x.x.' },
  pulse:      { kick: 'x.......x.......', hat: '..x...x...x...x.', rim: '....x.......x...' },
  pulseCalm:  { kick: 'x...............', hat: '..x.......x.....' },
  jungle:     { kick: 'x.....x...x.....', snare: '....x.......x...', shaker: 'xxxxxxxxxxxxxxxx', tom: '..........x..x.x' },
  jungleCalm: { kick: 'x.........x.....', shaker: 'x.x.x.x.x.x.x.x.' },
  driving:    { kick: 'X...x...X...x...', snare: '....X.......X...', hat: 'xxxxxxxxxxxxxxxx', openhat: '..............x.' },
  four:       { kick: 'x...x...x...x...', hat: '..x...x...x...x.' },
  breakbeat:  { kick: 'x.....x...x.....', snare: '....x.......x..x', hat: 'x.x.x.xxx.x.x.x.', clap: '............x...' },
  breakCalm:  { kick: 'x.........x.....', hat: 'x...x...x...x...' },
  epic:       { kick: 'X..x..x.X..x..x.', snare: '....X.......X...', hat: '..x...x...x...x.', tom: '..............xx' },
  epicCalm:   { kick: 'x.......x.......', tom: '..............x.', hat: '..x.......x.....' },
  fanfare:    { kick: 'X.......x.......', snare: '....x..x....xxxx' },
  doom:       { kick: 'x...............', tom: 'x.......x.......' },
});

const standardForm = (extra = []) => [
  { bars: 4, layers: ['pad', 'bass'] },
  { bars: 8, layers: ['pad', 'bass', 'drums', 'arp'] },
  { bars: 8, layers: ['pad', 'bass', 'drums', 'arp', 'lead'] },
  { bars: 4, layers: ['pad', 'arp', ...extra] },
  { bars: 8, layers: ['pad', 'bass', 'drums', 'lead'] },
];

export const TRACKS = Object.freeze({
  menu: {
    bpm: 80, root: 50, scale: 'aeolian', progression: [0, 5, 2, 6], intensity: 1, level: 0.6,
    echo: { beats: 0.75, feedback: 0.38, mix: 0.35 },
    layers: {
      bass: { preset: 'bassSaw', pattern: 'half', octave: -1 },
      pad: { preset: 'padWarm', octave: 0 },
      arp: { preset: 'arpBell', pattern: 'up8', octave: 1 },
      lead: { preset: 'leadBrass', octave: 1, density: 0.45, low: 0, high: 9 },
      drums: { pattern: 'march', gain: 0.8 },
    },
    form: standardForm(['lead']), loopFrom: 1,
  },
  galaxy: {
    bpm: 68, root: 52, scale: 'lydian', progression: [0, 1, 5, 4], intensity: 1, level: 0.75,
    echo: { beats: 1, feedback: 0.5, mix: 0.45 },
    layers: {
      bass: { preset: 'bassSub', pattern: 'whole', octave: -1 },
      pad: { preset: 'padGlass', octave: 0 },
      arp: { preset: 'arpBell', pattern: 'sparse', octave: 1 },
      lead: { preset: 'leadWhistle', octave: 1, density: 0.3, low: 0, high: 8 },
      drums: { pattern: 'ambient', gain: 0.5 },
    },
    form: [
      { bars: 4, layers: ['pad'] },
      { bars: 8, layers: ['pad', 'bass', 'arp'] },
      { bars: 8, layers: ['pad', 'bass', 'arp', 'lead', 'drums'] },
      { bars: 8, layers: ['pad', 'arp', 'lead'] },
    ],
    loopFrom: 1,
  },
  briefing: {
    bpm: 96, root: 48, scale: 'aeolian', progression: [0, 0, 5, 4], intensity: 1, level: 0.55,
    echo: { beats: 0.5, feedback: 0.3, mix: 0.3 },
    layers: {
      bass: { preset: 'bassPulse', pattern: 'eighths', octave: -1 },
      pad: { preset: 'padDark', octave: 0 },
      arp: { preset: 'arpPluck', pattern: 'broken8', octave: 1 },
      drums: { pattern: 'halftime', gain: 0.65 },
    },
    form: [
      { bars: 2, layers: ['pad', 'bass'] },
      { bars: 8, layers: ['pad', 'bass', 'drums'] },
      { bars: 8, layers: ['pad', 'bass', 'drums', 'arp'] },
    ],
    loopFrom: 1,
  },

  // ---------------------------------------------------------------- biome tracks (in-game)
  desert: {
    bpm: 100, root: 50, scale: 'phrygianDominant', progression: [0, 1, 0, 6], intensity: 0.4,
    echo: { beats: 0.75, feedback: 0.35, mix: 0.3 },
    layers: {
      bass: { preset: 'bassPulse', pattern: 'gallop', octave: -1 },
      pad: { preset: 'padWarm', octave: 0 },
      arp: { preset: 'arpPluck', pattern: 'random8', octave: 1 },
      lead: { preset: 'leadSquare', octave: 1, density: 0.5, low: 0, high: 9, minIntensity: 0.6 },
      drums: { pattern: 'tribal', calmPattern: 'tribalCalm', gain: 0.8 },
    },
    form: standardForm(['drums']), loopFrom: 1,
  },
  ice: {
    bpm: 88, root: 54, scale: 'dorian', progression: [0, 3, 5, 4], intensity: 0.4,
    echo: { beats: 0.75, feedback: 0.45, mix: 0.4 },
    layers: {
      bass: { preset: 'bassSub', pattern: 'half', octave: -1 },
      pad: { preset: 'padGlass', octave: 0 },
      arp: { preset: 'arpBell', pattern: 'updown16', octave: 1 },
      lead: { preset: 'leadWhistle', octave: 1, density: 0.35, low: 0, high: 9, minIntensity: 0.6 },
      drums: { pattern: 'pulse', calmPattern: 'pulseCalm', gain: 0.7 },
    },
    form: standardForm(), loopFrom: 1,
  },
  jungle: {
    bpm: 112, root: 55, scale: 'pentaMinor', progression: [0, 3, 2, 4], intensity: 0.4,
    echo: { beats: 0.5, feedback: 0.3, mix: 0.25 },
    layers: {
      bass: { preset: 'bassSaw', pattern: 'syncopated', octave: -1 },
      pad: { preset: 'padWarm', octave: 0 },
      arp: { preset: 'arpPluck', pattern: 'up16', octave: 1 },
      lead: { preset: 'leadSquare', octave: 1, density: 0.5, low: 0, high: 8, minIntensity: 0.6 },
      drums: { pattern: 'jungle', calmPattern: 'jungleCalm', gain: 0.8 },
    },
    form: standardForm(['drums']), loopFrom: 1,
  },
  moon: {
    bpm: 76, root: 47, scale: 'phrygian', progression: [0, 1, 0, 5], intensity: 0.4,
    echo: { beats: 1.5, feedback: 0.5, mix: 0.45 },
    layers: {
      bass: { preset: 'bassSub', pattern: 'whole', octave: -1 },
      pad: { preset: 'padDark', octave: 0 },
      arp: { preset: 'arpBell', pattern: 'sparse', octave: 1 },
      lead: { preset: 'leadWhistle', octave: 1, density: 0.25, low: 0, high: 8, minIntensity: 0.6 },
      drums: { pattern: 'halftime', calmPattern: 'doom', gain: 0.6 },
    },
    form: standardForm(), loopFrom: 1,
  },
  lava: {
    bpm: 126, root: 52, scale: 'harmonicMinor', progression: [0, 0, 5, 4], intensity: 0.4, level: 0.43,
    echo: { beats: 0.75, feedback: 0.3, mix: 0.25 },
    layers: {
      bass: { preset: 'bassAcid', pattern: 'pulse16', octave: -1 },
      pad: { preset: 'padDark', octave: 0 },
      arp: { preset: 'arpSaw', pattern: 'up16', octave: 1 },
      lead: { preset: 'leadBrass', octave: 1, density: 0.5, low: 0, high: 9, minIntensity: 0.6 },
      drums: { pattern: 'driving', calmPattern: 'four', gain: 0.85 },
    },
    form: standardForm(['drums']), loopFrom: 1,
  },
  toxic: {
    bpm: 104, root: 45, scale: 'wholeTone', progression: [0, 1, 0, 2], intensity: 0.4, level: 0.6,
    echo: { beats: 0.75, feedback: 0.45, mix: 0.4 },
    layers: {
      bass: { preset: 'bassAcid', pattern: 'syncopated', octave: -1 },
      pad: { preset: 'padDark', octave: 0 },
      arp: { preset: 'arpPluck', pattern: 'random8', octave: 1 },
      lead: { preset: 'leadSquare', octave: 1, density: 0.4, low: 0, high: 8, minIntensity: 0.6 },
      drums: { pattern: 'breakbeat', calmPattern: 'breakCalm', gain: 0.8 },
    },
    form: standardForm(), loopFrom: 1,
  },
  ashen: {
    bpm: 116, root: 48, scale: 'harmonicMinor', progression: [0, 5, 3, 4], intensity: 0.5,
    echo: { beats: 0.75, feedback: 0.35, mix: 0.3 },
    layers: {
      bass: { preset: 'bassSaw', pattern: 'octaves', octave: -1 },
      pad: { preset: 'padWarm', octave: 0 },
      arp: { preset: 'arpSaw', pattern: 'broken8', octave: 1 },
      lead: { preset: 'leadBrass', octave: 1, density: 0.55, low: 0, high: 10, minIntensity: 0.6 },
      drums: { pattern: 'epic', calmPattern: 'epicCalm', gain: 0.85 },
    },
    form: standardForm(['drums']), loopFrom: 1,
  },
  battle: {
    bpm: 132, root: 50, scale: 'aeolian', progression: [0, 6, 5, 6], intensity: 1, level: 0.4,
    echo: { beats: 0.75, feedback: 0.3, mix: 0.25 },
    layers: {
      bass: { preset: 'bassSaw', pattern: 'eighths', octave: -1 },
      pad: { preset: 'padDark', octave: 0 },
      arp: { preset: 'arpSaw', pattern: 'up16', octave: 1 },
      lead: { preset: 'leadBrass', octave: 1, density: 0.55, low: 0, high: 10 },
      drums: { pattern: 'driving', gain: 0.85 },
    },
    form: [
      { bars: 2, layers: ['bass', 'drums'] },
      { bars: 8, layers: ['pad', 'bass', 'drums', 'arp'] },
      { bars: 8, layers: ['pad', 'bass', 'drums', 'arp', 'lead'] },
    ],
    loopFrom: 1,
  },

  // ---------------------------------------------------------------- stingers (play once)
  victory: {
    bpm: 104, root: 48, scale: 'ionian', progression: [0, 3, 4, 0], intensity: 1, level: 0.6, loop: false,
    echo: { beats: 0.5, feedback: 0.3, mix: 0.3 },
    layers: {
      bass: { preset: 'bassSaw', pattern: 'half', octave: -1 },
      pad: { preset: 'stab', octave: 0 },
      lead: {
        preset: 'leadBrass', octave: 1,
        melody: [[0, 2, 4], [2, 2, 4], [4, 2, 4], [6, 10, 7], [16, 4, 5], [20, 4, 7], [24, 8, 10],
          [32, 4, 8], [36, 4, 6], [40, 4, 8], [44, 4, 11], [48, 16, 7]],
      },
      drums: { pattern: 'fanfare', gain: 0.8 },
    },
    form: [{ bars: 4, layers: ['pad', 'bass', 'lead', 'drums'] }, { bars: 1, layers: [] }],
  },
  defeat: {
    bpm: 66, root: 45, scale: 'aeolian', progression: [0, 5, 3, 4], intensity: 1, loop: false,
    echo: { beats: 1, feedback: 0.45, mix: 0.4 },
    layers: {
      bass: { preset: 'bassSub', pattern: 'whole', octave: -1 },
      pad: { preset: 'padDark', octave: 0 },
      lead: {
        preset: 'leadWhistle', octave: 1,
        melody: [[0, 8, 4], [8, 8, 3], [16, 8, 2], [24, 8, 1], [32, 8, 1], [40, 8, -1], [48, 16, 0]],
      },
      drums: { pattern: 'doom', gain: 0.8 },
    },
    form: [{ bars: 4, layers: ['pad', 'bass', 'lead', 'drums'] }, { bars: 1, layers: [] }],
  },
});

export const TRACK_KEYS = Object.freeze(Object.keys(TRACKS));
