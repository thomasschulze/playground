// Polls the audio meters once per animation frame and hands each level to whoever watches it. Meters are display only,
// so this lives in the UI and never touches the audio clock.

/**
 * @param {() => Record<string, number>} readLevels  e.g. `controller.levels`
 * @returns {{watch: (id: string, listener: (level: number) => void) => void, dispose: () => void}}
 */
export function createMeterLoop(readLevels) {
  /** @type {Map<string, Array<(level: number) => void>>} */
  const watchers = new Map();
  let frame = requestAnimationFrame(tick);

  function tick() {
    const levels = readLevels();
    for (const [id, listeners] of watchers) for (const listener of listeners) listener(levels[id] ?? 0);
    frame = requestAnimationFrame(tick);
  }

  return {
    watch(id, listener) {
      watchers.set(id, [...(watchers.get(id) ?? []), listener]);
    },
    dispose() {
      cancelAnimationFrame(frame);
      watchers.clear();
    },
  };
}
