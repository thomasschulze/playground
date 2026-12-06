// Master chain of the original game (engine.js `_buildGraph`): music bus -> master -> glue compressor -> limiter -> destination.
// Shared by the realtime player and the offline renderer so both sound the same.

/**
 * @param {BaseAudioContext} ctx
 * @param {{bus?: number, master?: number}} [gains]
 * @returns {{input: GainNode, master: GainNode, tap: AudioNode}} `input` is where tracks connect; `tap` is the final node (analyser input)
 */
export function buildMaster(ctx, { bus = 0.55, master = 0.8 } = {}) {
  const busGain = ctx.createGain();
  busGain.gain.value = bus;
  const masterGain = ctx.createGain();
  masterGain.gain.value = master;

  const glue = ctx.createDynamicsCompressor();
  glue.threshold.value = -16;
  glue.knee.value = 12;
  glue.ratio.value = 3.5;
  glue.attack.value = 0.004;
  glue.release.value = 0.25;

  const limiter = ctx.createDynamicsCompressor();
  limiter.threshold.value = -2;
  limiter.knee.value = 0;
  limiter.ratio.value = 20;
  limiter.attack.value = 0.001;
  limiter.release.value = 0.1;

  busGain.connect(masterGain);
  masterGain.connect(glue);
  glue.connect(limiter);
  limiter.connect(ctx.destination);
  return { input: busGain, master: masterGain, tap: limiter };
}
