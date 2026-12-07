// Polls the audio meters once per animation frame and hands each level to whoever watches it. Meters are display only,
// so this lives in the UI and never touches the audio clock.

/**
 * Something that hands out meter levels. `watch` returns the function that stops watching.
 * @typedef {object} Meters
 * @property {(id: string, listener: (level: number) => void) => (() => void)} watch
 * @property {() => void} dispose
 */

/**
 * @param {() => Record<string, number>} readLevels  e.g. `controller.levels`
 * @returns {Meters}
 */
export function createMeterLoop(readLevels) {
  /** @type {Map<string, Set<(level: number) => void>>} */
  const watchers = new Map();
  let frame = requestAnimationFrame(tick);

  function tick() {
    const levels = readLevels();
    for (const [id, listeners] of watchers) for (const listener of listeners) listener(levels[id] ?? 0);
    frame = requestAnimationFrame(tick);
  }

  return {
    watch(id, listener) {
      if (!watchers.has(id)) watchers.set(id, new Set());
      watchers.get(id).add(listener);
      return () => watchers.get(id)?.delete(listener);
    },
    dispose() {
      cancelAnimationFrame(frame);
      watchers.clear();
    },
  };
}
