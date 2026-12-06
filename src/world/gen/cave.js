import { T } from '../../data/tiles.js';
import { Level } from '../level.js';
import { RNG } from '../../core/rng.js';
import { fbm } from '../../core/noise.js';
import { DIRS8 } from '../../core/constants.js';

/** Höhlenartige Ruinenlandschaft per zellulärem Automaten; größte zusammenhängende Fläche bleibt. */
export function generateCave({ id, name, w, h, depth, seed, biome }) {
  const rng = new RNG(seed);
  const L = new Level({ id, name, biome, w, h, depth, seed });
  let open = new Uint8Array(w * h);
  const count = (a, x, y) => { let c = 0; for (const [dx, dy] of DIRS8) c += a[(y + dy) * w + x + dx]; return c; };
  for (let attempt = 0; attempt < 8; attempt++) {
    open = new Uint8Array(w * h);
    for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) open[y * w + x] = rng.chance(0.6) ? 1 : 0;
    for (let it = 0; it < 4; it++) {
      const n = new Uint8Array(w * h);
      for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) {
        const c = count(open, x, y);
        n[y * w + x] = open[y * w + x] ? (c >= 4 ? 1 : 0) : (c >= 6 ? 1 : 0);
      }
      open = n;
    }
    let total = 0; for (let i = 0; i < w * h; i++) total += open[i];
    if (total > w * h * 0.42) break;
  }
  // größte Region
  const seen = new Int32Array(w * h).fill(-1);
  let best = -1, bestSize = 0, rid = 0;
  const sizes = [];
  for (let i = 0; i < w * h; i++) {
    if (!open[i] || seen[i] >= 0) continue;
    const q = [i]; seen[i] = rid; let k = 0;
    while (k < q.length) {
      const c = q[k++], cx = c % w, cy = (c / w) | 0;
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const j = (cy + dy) * w + cx + dx;
        if (open[j] && seen[j] < 0) { seen[j] = rid; q.push(j); }
      }
    }
    sizes.push(q.length);
    if (q.length > bestSize) { bestSize = q.length; best = rid; }
    rid++;
  }
  for (let i = 0; i < w * h; i++) open[i] = seen[i] === best ? 1 : 0;

  // Gelände: Wandtyp-Mix und Bodenmaterial
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const i = y * w + x;
    if (open[i]) {
      const n = fbm(x, y, 6, seed), m = fbm(x, y, 9, seed + 3);
      L.tiles[i] = n > 0.6 ? T.GRAS : n < 0.32 ? (m > 0.5 ? T.BETON : T.ERDE) : (m > 0.55 ? T.BETON : T.ASPHALT);
    } else {
      L.tiles[i] = fbm(x, y, 5, seed + 11) > 0.52 ? T.ZIEGELWAND : T.SCHUTTWAND;
    }
  }
  const cells = [];
  for (let i = 0; i < w * h; i++) if (open[i]) cells.push({ x: i % w, y: (i / w) | 0 });
  L.meta = { ambient: 'ruinen', cells: null };
  return { level: L, cells, rng };
}
