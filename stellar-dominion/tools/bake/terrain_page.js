// Im Browser: rendert das Gelände einer Mission mit dem echten TerrainRenderer des JS-Spiels.
import { TerrainRenderer } from '/stellar-dominion-js/src/gfx/terrain/TerrainRenderer.js';
import { LiquidAnimator } from '/stellar-dominion-js/src/gfx/terrain/LiquidAnimator.js';
import { MISSIONS } from '/stellar-dominion-js/src/data/missions.js';
import { createWorld } from '/stellar-dominion-js/src/sim/index.js';

export function bakeTerrain(n) {
  const def = MISSIONS.find((m) => m.id === n);
  const sim = createWorld(def, { difficulty: 'normal' });
  const r = new TerrainRenderer().render(sim.map);
  const mm = document.createElement('canvas');
  mm.width = sim.map.w; mm.height = sim.map.h;
  const g = mm.getContext('2d');
  const img = g.createImageData(sim.map.w, sim.map.h);
  new Uint32Array(img.data.buffer).set(r.minimap);
  g.putImageData(img, 0, 0);
  return {
    base: r.canvas.toDataURL('image/png'),
    liquid: r.liquidMask ? r.liquidMask.toDataURL('image/png') : null,
    minimap: mm.toDataURL('image/png'),
    meta: { mission: n, biome: r.biomeKey, crystalKey: r.crystalKey, liquidKind: r.liquidKind, w: sim.map.w, h: sim.map.h, width_px: r.canvas.width, height_px: r.canvas.height },
  };
}

/** Eine Streifen-Textur (8 Frames nebeneinander, je 96 px) pro Flüssigkeitsart. */
export function bakeLiquidFrames() {
  const out = {};
  for (const kind of ['water', 'lava', 'acid']) {
    const la = new LiquidAnimator(kind, document.createElement('canvas'));
    const c = document.createElement('canvas');
    c.width = 96 * la.frames.length; c.height = 96;
    const g = c.getContext('2d');
    la.frames.forEach((f, i) => g.drawImage(f, i * 96, 0));
    out[kind] = c.toDataURL('image/png');
  }
  return out;
}
