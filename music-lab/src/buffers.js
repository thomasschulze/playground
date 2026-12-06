// Bridge between the pure DSP layer and Web Audio.

/** Copy a pure SampleBuffer into a Web Audio AudioBuffer of the given context. */
export function toAudioBuffer(ctx, sampleBuffer) {
  const ab = ctx.createBuffer(1, sampleBuffer.data.length, sampleBuffer.sampleRate);
  if (ab.copyToChannel) ab.copyToChannel(sampleBuffer.data, 0);
  else ab.getChannelData(0).set(sampleBuffer.data);
  return ab;
}
