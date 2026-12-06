// Dev-only audio preview page (not shipped with the game).
import { createAudio, SFX_NAMES, TRACK_KEYS, VOICE_KEYS } from '../../src/audio/index.js';
import { SFX_RECIPES } from '../../src/audio/sfx-recipes.js';
import { TRACKS } from '../../src/audio/music-tracks.js';
import { TrackPlayer } from '../../src/audio/sequencer.js';
import { toAudioBuffer } from '../../src/audio/buffers.js';

const audio = createAudio();
const $ = (id) => document.getElementById(id);

function button(parent, label, onClick) {
  const b = document.createElement('button');
  b.textContent = label;
  b.addEventListener('click', onClick);
  b.addEventListener('mouseenter', () => audio.uiHover());
  parent.appendChild(b);
  return b;
}

$('start').addEventListener('click', () => {
  $('status').textContent = audio.unlock() ? 'aktiv' : 'Web Audio nicht verfügbar';
});

for (const key of TRACK_KEYS) {
  button($('tracks'), key, (ev) => {
    audio.music.play(key);
    document.querySelectorAll('#tracks button').forEach((b) => b.classList.toggle('on', b === ev.target));
  });
}
button($('tracks'), '■ Stopp', () => audio.music.stop({ fade: 1 }));
$('intensity').addEventListener('input', (e) => audio.music.setIntensity(Number(e.target.value)));

for (const name of SFX_NAMES) button($('sfx'), name, () => audio.sfx(name, { pan: (Math.random() - 0.5) }));
for (const key of VOICE_KEYS) button($('voice'), key, () => audio.voice.say(key));

for (const bus of ['master', 'music', 'sfx', 'voice']) {
  const label = document.createElement('label');
  label.textContent = `${bus} `;
  const r = document.createElement('input');
  Object.assign(r, { type: 'range', min: 0, max: 1, step: 0.05, value: audio.getVolumes()[bus] });
  r.addEventListener('input', () => audio.setVolumes({ [bus]: Number(r.value) }));
  label.appendChild(r);
  $('vol').appendChild(label);
}

// ---------------------------------------------------------------- verification hooks
function analyse(buffer) {
  let peak = 0; let sum = 0; let last = 0; let n = 0;
  for (let c = 0; c < buffer.numberOfChannels; c++) {
    const d = buffer.getChannelData(c);
    for (let i = 0; i < d.length; i++) {
      const a = Math.abs(d[i]);
      if (a > peak) peak = a;
      if (a > 0.003) last = Math.max(last, i);
      sum += d[i] * d[i]; n++;
    }
  }
  return { peak, rms: Math.sqrt(sum / n), audibleSec: last / buffer.sampleRate };
}

window.__audioTest = {
  audio,
  SFX_NAMES,
  TRACK_KEYS,
  VOICE_KEYS,
  async renderSfx(name) {
    const sb = SFX_RECIPES[name].render(24000);
    const ctx = new OfflineAudioContext(1, Math.ceil(44100 * (sb.duration + 0.1)), 44100);
    const src = ctx.createBufferSource();
    src.buffer = toAudioBuffer(ctx, sb);
    src.connect(ctx.destination);
    src.start();
    return analyse(await ctx.startRendering());
  },
  async renderTrack(key, seconds) {
    const ctx = new OfflineAudioContext(2, Math.ceil(44100 * seconds), 44100);
    const player = new TrackPlayer(ctx, ctx.destination, TRACKS[key], { seed: 3, intensity: 1 });
    player.start(0, 0.01);
    player.scheduleUntil(seconds);
    return analyse(await ctx.startRendering());
  },
};
