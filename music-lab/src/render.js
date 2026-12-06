// Offline rendering of a track spec to PCM (OfflineAudioContext) – browser only.

import { TrackPlayer } from './sequencer.js';
import { buildMaster } from './master.js';
import { timeline, peakOf } from './lab-utils.js';

/**
 * @param {object} spec track spec (see music-tracks.js)
 * @param {{seed?: number, intensity?: number, mode?: 'loop'|'full', loops?: number, sampleRate?: number, peakLimit?: number}} [opts]
 *   mode 'loop': the seamless loop part only (intro and the first pass are rendered but cut away, so the echo tail wraps);
 *   mode 'full': intro + `loops` passes of the loop part (stingers: the whole form plus tail).
 * @returns {Promise<{channels: Float32Array[], sampleRate: number, seconds: number, peak: number, scale: number}>}
 */
export async function renderTrack(spec, { seed = 1, intensity, mode = 'full', loops = 2, sampleRate = 44100, peakLimit = 0.98 } = {}) {
  const t = timeline(spec);
  const lvl = intensity ?? spec.intensity ?? 1;
  const looping = t.looping && t.loopBars > 0;
  let bars;
  let cutFrom = 0;
  let cutBars = 0;
  if (!looping) {
    bars = t.totalBars;
  } else if (mode === 'loop') {
    bars = t.introBars + 2 * t.loopBars;
    cutFrom = t.introBars + t.loopBars;
    cutBars = t.loopBars;
  } else {
    bars = t.introBars + Math.max(1, loops) * t.loopBars;
  }
  const tail = looping ? 1.5 : 2;
  const frames = Math.ceil((bars * t.barSec + (mode === 'loop' && looping ? 0 : tail)) * sampleRate);
  const ctx = new OfflineAudioContext(2, frames, sampleRate);
  const master = buildMaster(ctx);
  const player = new TrackPlayer(ctx, master.input, spec, { seed, intensity: lvl });
  player.start(0, 0.01);
  player.scheduleUntil(bars * t.barSec - 1e-6);
  const rendered = await ctx.startRendering();
  let channels = [rendered.getChannelData(0).slice(), rendered.getChannelData(1).slice()];
  if (looping && mode === 'loop') {
    const from = Math.round(cutFrom * t.barSec * sampleRate);
    const len = Math.round(cutBars * t.barSec * sampleRate);
    channels = channels.map((c) => c.slice(from, from + len));
  }
  const peak = peakOf(channels);
  let scale = 1;
  if (peak > peakLimit) {
    scale = peakLimit / peak;
    for (const c of channels) for (let i = 0; i < c.length; i++) c[i] *= scale;
  }
  return { channels, sampleRate, seconds: channels[0].length / sampleRate, peak: peak * scale, scale };
}
