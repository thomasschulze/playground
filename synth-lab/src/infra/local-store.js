// Persistence adapter over localStorage. Reading and writing are I/O boundaries, so every failure is swallowed:
// the app simply runs without saved state. That includes the browser refusing access to `localStorage` itself
// (it throws a SecurityError when storage is blocked), so the backend is resolved lazily inside the guard.

/** The no-op backend used when storage is unavailable: nothing is ever found, nothing is kept. */
const NO_BACKEND = Object.freeze({ getItem: () => null, setItem: () => {} });

function resolveBackend(backend) {
  try {
    return backend ?? globalThis.localStorage ?? NO_BACKEND;
  } catch {
    return NO_BACKEND;
  }
}

/**
 * @param {string} key  where the data lives (the session store's SESSION_STORAGE_KEY)
 * @param {Pick<Storage, 'getItem'|'setItem'>} [backend] defaults to `localStorage`
 * @returns {import('../app/session-store.js').KeyValueStore}
 */
export function createLocalStore(key, backend) {
  return {
    /** @returns {any} the saved JSON, or null when there is none or it cannot be read */
    load() {
      try {
        return JSON.parse(resolveBackend(backend).getItem(key) ?? 'null');
      } catch {
        return null;
      }
    },
    save(data) {
      try {
        resolveBackend(backend).setItem(key, JSON.stringify(data));
      } catch {
        // storage full or disabled
      }
    },
  };
}
