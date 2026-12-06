// Browser-Einstieg für tools/godot/bake_art.mjs (wird per esbuild gebündelt und in Chromium ausgeführt).
// Rendert die gesamte prozedurale Pixel-Art (Kacheln, Props, Akteure, Icons) in Atlas-Canvases und liefert
// PNG-Data-URLs plus Manifest zurück. Nutzt ausschließlich die vorhandenen Module aus src/render/art/.
import { TileAtlas, wallKind, serverLeds } from '../../src/render/art/tiles.js';
import { PropAtlas, ANIM_FPS } from '../../src/render/art/props.js';
import { buildActorFrames, heroSpec } from '../../src/render/art/actors.js';
import { iconCanvas } from '../../src/render/art/icons.js';
import { TILE_DEFS, PROP_DEFS, T } from '../../src/data/tiles.js';
import { ENEMIES } from '../../src/data/enemies.js';
import { NPCS } from '../../src/data/quests.js';
import { CLASSES } from '../../src/data/classes.js';
import { BASES } from '../../src/data/items.js';
import { SKILLS } from '../../src/data/skills.js';
import { STATUS } from '../../src/data/status.js';
import { ITEM, SK } from '../../src/render/art/icons.js?exports';

/** Shelf-Packer: legt Canvases zeilenweise in einen Atlas fester Breite. Identische Bilder werden zusammengelegt. */
class Packer {
  constructor(width = 1024) { this.width = width; this.items = []; this.seen = new Map(); this.x = 0; this.y = 0; this.rowH = 0; }
  static hash(c) {
    const d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data;
    let h = 2166136261 >>> 0, opaque = false;
    for (let i = 0; i < d.length; i++) { h = Math.imul(h ^ d[i], 16777619) >>> 0; if (i % 4 === 3 && d[i]) opaque = true; }
    return { key: `${c.width}x${c.height}:${h}`, opaque };
  }
  /** Liefert [x,y,w,h] oder null für vollständig transparente Canvases (wenn skipEmpty). */
  add(c, { skipEmpty = false } = {}) {
    const { key, opaque } = Packer.hash(c);
    if (skipEmpty && !opaque) return null;
    if (this.seen.has(key)) return this.seen.get(key);
    if (this.x + c.width > this.width) { this.x = 0; this.y += this.rowH; this.rowH = 0; }
    const r = [this.x, this.y, c.width, c.height];
    this.items.push({ c, r });
    this.x += c.width; this.rowH = Math.max(this.rowH, c.height);
    this.seen.set(key, r);
    return r;
  }
  render() {
    const h = this.y + this.rowH;
    const out = document.createElement('canvas'); out.width = this.width; out.height = Math.max(1, h);
    const x = out.getContext('2d');
    for (const { c, r } of this.items) x.drawImage(c, r[0], r[1]);
    return out.toDataURL('image/png');
  }
}

const POSE_NAMES = ['idle0', 'idle1', 'walk0', 'walk1', 'attack'];
const iconOf = (id) => BASES[id]?.icon;
const classEquipment = (c) => Object.fromEntries(['weapon', 'offhand', 'body', 'head', 'feet'].filter((s) => c[s]).map((s) => [s, { icon: iconOf(c[s]) }]));

/** Ausrüstungs-Kombinationen für die Referenzbilder des Held-Generators (Phase 7). */
const HERO_COMBOS = [
  { name: 'brecher_standard', cls: 'brecher', eq: null },
  { name: 'spaeher_standard', cls: 'spaeher', eq: null },
  { name: 'hacker_standard', cls: 'hacker', eq: null },
  { name: 'brecher_axt_riot_kevlar', cls: 'brecher', eq: { weapon: 'axe', offhand: 'riot', body: 'coat', head: 'combathelm', feet: 'combatboots' } },
  { name: 'brecher_speer_stopp_weste', cls: 'brecher', eq: { weapon: 'spear', offhand: 'stopsign', body: 'vest', head: 'hardhat', feet: 'boots' } },
  { name: 'brecher_stromklinge_exo', cls: 'brecher', eq: { weapon: 'shockblade', offhand: 'riot', body: 'exo', head: 'moto', feet: 'combatboots' } },
  { name: 'spaeher_gewehr_brille', cls: 'spaeher', eq: { weapon: 'rifle', body: 'vest', head: 'goggles', feet: 'sneakers' } },
  { name: 'spaeher_armbrust_kappe', cls: 'spaeher', eq: { weapon: 'crossbow', body: 'jacket', head: 'cap', feet: 'boots' } },
  { name: 'spaeher_railgun_exo', cls: 'spaeher', eq: { weapon: 'railgun', body: 'exo', head: 'combathelm', feet: 'combatboots' } },
  { name: 'hacker_handschuh_helm', cls: 'hacker', eq: { weapon: 'glove', offhand: 'cap', body: 'coat', head: 'moto', feet: 'sneakers' } },
  { name: 'hacker_stab_weste', cls: 'hacker', eq: { weapon: 'staff', offhand: 'cap', body: 'vest', head: 'goggles', feet: 'boots' } },
  { name: 'hacker_messer_blank', cls: 'hacker', eq: { weapon: 'knife', body: 'jacket' } },
];

window.bakeAll = () => {
  const manifest = { version: 1, tile: 32, atlases: { tiles: 'tiles.png', props: 'props.png', actors: 'actors.png', icons: 'icons.png' }, floors: {}, fronts: {}, tops: {}, props: {}, actors: {}, icons: {}, leds: {} };
  const tiles = new Packer(1024), props = new Packer(1024), actors = new Packer(1024), icons = new Packer(512);

  // ---- Kacheln
  const atlas = new TileAtlas();
  const kinds = new Map(); // wall kind -> repräsentative Kachel
  for (const [k, def] of Object.entries(TILE_DEFS)) {
    const t = Number(k);
    if (def.wall) { const kind = wallKind(t); if (kind && !kinds.has(kind)) kinds.set(kind, t); }
    else for (let v = 0; v < atlas.V; v++) manifest.floors[`${t}:${v}`] = tiles.add(atlas.floorCanvas(t, v));
  }
  for (const [kind, t] of kinds) {
    for (let v = 0; v < atlas.V; v++) manifest.fronts[`${kind}:${v}`] = tiles.add(atlas.frontCanvas(t, v));
    for (let v = 0; v < 4; v++) manifest.tops[`${kind}:${v}`] = tiles.add(atlas.topCanvas(t, v));
  }
  for (let v = 0; v < atlas.V; v++) manifest.leds[String(v)] = serverLeds(v);
  manifest.wallKinds = Object.fromEntries([...Object.entries(TILE_DEFS)].filter(([, d]) => d.wall).map(([k]) => [k, wallKind(Number(k))]));

  // ---- Props (alle Typen × Seed-Varianten, alle Animationsframes samt Glow)
  const propAtlas = new PropAtlas();
  const svTypes = new Set(['baum', 'busch', 'fass', 'wrack', 'schrott', 'trummer', 'knochen', 'kabel', 'fels']);
  for (const type of [...Object.keys(PROP_DEFS), 'truhe_open']) {
    for (let sv = 0; sv < (svTypes.has(type) ? 4 : 1); sv++) {
      const p = propAtlas.get(type, sv);
      manifest.props[`${type}:${sv}`] = {
        w: p.w, h: p.h, ground: p.ground, fps: p.fps,
        frames: p.frames.map((c) => props.add(c)),
        glow: p.glow.map((c) => props.add(c, { skipEmpty: true })),
      };
    }
  }
  manifest.animFps = ANIM_FPS;

  // ---- Akteure: alle Sprite-Schlüssel × 5 Posen (+ Glow). Helden als Phase-A-Platzhalter mit Klassen-Standardausrüstung.
  const addActor = (key, built) => {
    manifest.actors[key] = { w: built.w, h: built.h, frames: {}, glow: {} };
    for (const pose of POSE_NAMES) {
      manifest.actors[key].frames[pose] = actors.add(built.frames[pose].c);
      manifest.actors[key].glow[pose] = actors.add(built.frames[pose].glow, { skipEmpty: true });
    }
  };
  const spriteKeys = new Set([...Object.values(ENEMIES).map((e) => e.sprite), ...Object.values(NPCS).map((n) => n.sprite)]);
  for (const key of [...spriteKeys].sort()) addActor(key, buildActorFrames(key));
  for (const [id, c] of Object.entries(CLASSES)) {
    addActor(`hero:${id}`, buildActorFrames('hero', heroSpec(c.look, classEquipment(c))));
    addActor(`hero_title:${id}`, buildActorFrames('hero', heroSpec(c.look, {})));
  }

  // ---- Icons (24×24): alle ITEM- und SK-Schlüssel
  for (const key of Object.keys(ITEM)) manifest.icons[`item:${key}`] = icons.add(iconCanvas(key, 'item'));
  for (const key of Object.keys(SK)) manifest.icons[`skill:${key}`] = icons.add(iconCanvas(key, 'skill'));
  manifest.iconUse = {
    items: Object.fromEntries(Object.entries(BASES).map(([id, b]) => [id, b.icon])),
    skills: Object.fromEntries(Object.entries(SKILLS).map(([id, s]) => [id, s.icon])),
    status: Object.fromEntries(Object.entries(STATUS).map(([id, s]) => [id, s.icon])),
  };

  // ---- Referenzbilder des Helden (nur Frames, kein Glow): ein Streifen mit 5 Posen je Kombination
  const heroRefs = HERO_COMBOS.map((combo) => {
    const c = CLASSES[combo.cls];
    const eq = combo.eq ? Object.fromEntries(Object.entries(combo.eq).map(([slot, icon]) => [slot, { icon }])) : classEquipment(c);
    const b = buildActorFrames('hero', heroSpec(c.look, eq));
    const strip = document.createElement('canvas'); strip.width = b.w * 5; strip.height = b.h;
    const x = strip.getContext('2d');
    POSE_NAMES.forEach((pose, i) => x.drawImage(b.frames[pose].c, i * b.w, 0));
    return { name: combo.name, cls: combo.cls, equipment: combo.eq || Object.fromEntries(Object.entries(eq).map(([s, o]) => [s, o.icon])), w: b.w, h: b.h, poses: POSE_NAMES, png: strip.toDataURL('image/png') };
  });

  return {
    manifest,
    atlases: { 'tiles.png': tiles.render(), 'props.png': props.render(), 'actors.png': actors.render(), 'icons.png': icons.render() },
    heroRefs,
  };
};
