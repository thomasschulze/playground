import { TILE, dist } from '../core/constants.js';
import { hash2 } from '../core/rng.js';
import { T, TILE_DEFS, PROP_DEFS } from '../data/tiles.js';
import { ENEMIES } from '../data/enemies.js';
import { STATUS } from '../data/status.js';
import { CLASSES } from '../data/classes.js';
import { TileAtlas, wallKind, serverLeds } from './art/tiles.js';
import { PropAtlas } from './art/props.js';
import { buildActorFrames, heroSpec, heroKey } from './art/actors.js';
import { iconCanvas } from './art/icons.js';
import { Particles } from './particles.js';
import { Lighting, AMBIENT } from './lighting.js';
import { PixelBuffer } from './pixel.js';
import { vnoise } from '../core/noise.js';

const FONT = '"Pixelify Sans", "VT323", ui-monospace, monospace';
const ELEM_COLOR = { elektro: ['#3fe0ff', '#bff6ff', '#ffffff'], feuer: ['#ff6a1a', '#ffb02a', '#ffe08a'], gift: ['#6bf0b0', '#a8ffd0'], physisch: ['#ffd070', '#ffffff', '#c8b090'], blutung: ['#a01818', '#d02a2a'] };

/** Aufbau und Darstellung der Welt. Reagiert auf Game-Events, besitzt keine Spiellogik. */
export class Renderer {
  constructor(canvas, game) {
    this.cv = canvas; this.ctx = canvas.getContext('2d');
    this.game = game;
    this.tiles = new TileAtlas(); this.props = new PropAtlas();
    this.particles = new Particles();
    this.lighting = new Lighting();
    this.sprites = new Map(); this.heroCache = new Map();
    this.views = new Map(); this.ghosts = []; this.floats = []; this.barks = []; this.projectiles = []; this.rings = []; this.flashLights = [];
    this.genericLights = new Map();
    this.scale = 2; this.vw = 640; this.vh = 360;
    this.cam = { x: 0, y: 0, tx: 0, ty: 0 };
    this.shake = 0; this.hurtFlash = 0; this.lightning = 0; this.time = 0;
    this.bake = null; this.fog = null; this.level = null;
    this.overlays = { valid: [], aoe: [], path: [], hover: null, color: '#ffd24a' };
    this.hitDelay = new Map();
    this.rain = []; this.reduced = false;
    this.hatch = this.makeHatch();
    this.bind();
    this.resize();
  }

  // ---------------------------------------------------------------- Setup
  resize() {
    const W = window.innerWidth, H = window.innerHeight;
    const s = Math.max(2, Math.min(4, Math.floor(W / 580)));
    this.scale = s;
    this.vw = Math.ceil(W / s); this.vh = Math.ceil(H / s);
    this.cv.width = this.vw; this.cv.height = this.vh;
    this.cv.style.width = `${this.vw * s}px`; this.cv.style.height = `${this.vh * s}px`;
    this.lighting.resize(this.vw, this.vh);
    this.scene = this.scene || document.createElement('canvas');
    this.scene.width = this.vw; this.scene.height = this.vh;
    this.sctx = this.scene.getContext('2d');
    this.sctx.imageSmoothingEnabled = false;
    this.rain = Array.from({ length: Math.round(this.vw * this.vh / 700) }, () => ({ x: Math.random() * this.vw, y: Math.random() * this.vh, s: 0.6 + Math.random() * 0.8 }));
  }
  makeHatch() {
    const c = document.createElement('canvas'); c.width = c.height = 8;
    const x = c.getContext('2d'); x.strokeStyle = 'rgba(255,60,40,0.55)'; x.lineWidth = 1.5;
    x.beginPath(); x.moveTo(-2, 10); x.lineTo(10, -2); x.moveTo(-2, 6); x.lineTo(6, -2); x.moveTo(2, 10); x.lineTo(10, 2); x.stroke();
    return c;
  }
  genericLight(color, r) {
    const k = `${color}:${r}`;
    if (!this.genericLights.has(k)) this.genericLights.set(k, this.lighting.makeSprite(null, 0, 0, r, color, false));
    return this.genericLights.get(k);
  }

  bind() {
    const g = this.game.bus;
    g.on('levelchanged', ({ level }) => this.loadLevel(level));
    g.on('move', (e) => this.onMove(e));
    g.on('attack', (e) => this.onAttack(e));
    g.on('hit', (e) => this.onHit(e));
    g.on('miss', (e) => { const t = e.target; this.addFloat(t.x, t.y, 'daneben', '#c8c8d8', 0, false); });
    g.on('death', (e) => this.onDeath(e));
    g.on('heal', (e) => { this.addFloat(e.target.x, e.target.y, `+${e.amount}`, '#7fe08a'); });
    g.on('float', (e) => this.addFloat(e.x, e.y, e.text, e.color));
    g.on('bark', (e) => this.barks.push({ actor: e.actor, text: e.text, t: 0, life: 2.6 }));
    g.on('alert', (e) => { const v = this.viewOf(e.actor); v.alert = 1.0; });
    g.on('fx', (e) => this.onFx(e));
    g.on('projectile', (e) => this.spawnProjectile(e));
    g.on('smash', (e) => this.onSmash(e));
    g.on('chestopen', (e) => { const px = (e.prop.x + 0.5) * TILE, py = (e.prop.y + 0.3) * TILE; this.particles.burst(px, py, 26, { color: ['#ffd24a', '#fff2a0', '#ffffff'], glow: true, speed: 70, up: 40, life: 0.8 }); this.flashLight(px, py, '#ffd24a', 5, 0.5, 0.7); });
    g.on('itemspawn', (e) => { const px = (e.x + 0.5) * TILE, py = (e.y + 0.5) * TILE; this.particles.burst(px, py, 6, { color: ['#ffd24a', '#fff'], glow: true, speed: 30, up: 30, life: 0.5, size: 1 }); });
    g.on('levelup', () => { const p = this.game.player; const px = (p.x + 0.5) * TILE, py = (p.y + 0.5) * TILE; this.particles.burst(px, py, 40, { color: ['#ffd24a', '#fff2a0', '#7fe0ff'], glow: true, speed: 90, up: 80, life: 1.1 }); this.flashLight(px, py, '#ffe8a0', 8, 0.9, 0.9); });
    g.on('bossdown', (e) => { this.shake = 10; this.flash = 1; });
  }

  // ---------------------------------------------------------------- Level backen
  loadLevel(level) {
    this.level = level;
    this.lighting.setLevel(level);
    this.views.clear(); this.ghosts = []; this.floats = []; this.barks = []; this.projectiles = []; this.rings = []; this.flashLights = [];
    this.particles.list = [];
    this.bakeLevel(level);
    this.fogA = new Float32Array(level.w * level.h).fill(1);
    this.fogMask = document.createElement('canvas'); this.fogMask.width = level.w; this.fogMask.height = level.h;
    this.fogBig = document.createElement('canvas'); this.fogBig.width = level.w * 4; this.fogBig.height = level.h * 4;
    this.fogDirty = true;
    this.amb = AMBIENT[level.biome] || AMBIENT.ruinen;
    this.playerLightKey = null;
    const p = this.game.player;
    this.cam.x = this.cam.tx = (p.x + 0.5) * TILE - this.vw / 2; this.cam.y = this.cam.ty = (p.y + 0.5) * TILE - this.vh / 2;
    // Server-LED-Positionen vorbereiten
    this.leds = [];
    for (let y = 0; y < level.h; y++) for (let x = 0; x < level.w; x++) {
      if (level.tiles[y * level.w + x] === T.SERVERWAND && !level.isWall(x, y + 1)) for (const [lx, ly, ph] of serverLeds(level.variant[y * level.w + x] % 6)) this.leds.push({ x: x * TILE + lx, y: y * TILE + ly, ph });
    }
  }
  bakeLevel(L) {
    const W = L.w * TILE, H = L.h * TILE;
    const c = document.createElement('canvas'); c.width = W; c.height = H;
    const x = c.getContext('2d'); x.imageSmoothingEnabled = false;
    x.fillStyle = '#05060a'; x.fillRect(0, 0, W, H);
    const wall = (tx, ty) => !L.inBounds(tx, ty) || L.isWall(tx, ty);
    for (let ty = 0; ty < L.h; ty++) for (let tx = 0; tx < L.w; tx++) {
      const i = ty * L.w + tx, t = L.tiles[i], v = L.variant[i];
      const def = TILE_DEFS[t];
      if (def.wall) {
        if (t === T.VOID) { x.fillStyle = '#05060a'; x.fillRect(tx * TILE, ty * TILE, TILE, TILE); continue; }
        const south = wall(tx, ty + 1);
        x.drawImage(south ? this.tiles.topCanvas(t, v) : this.tiles.frontCanvas(t, v), tx * TILE, ty * TILE);
        // Kanten: Oberseiten, die an Boden grenzen, bekommen eine Schattenkante
        if (south) {
          x.fillStyle = 'rgba(0,0,0,0.28)';
          if (!wall(tx - 1, ty)) x.fillRect(tx * TILE, ty * TILE, 2, TILE);
          if (!wall(tx + 1, ty)) x.fillRect(tx * TILE + TILE - 2, ty * TILE, 2, TILE);
        } else {
          x.fillStyle = 'rgba(0,0,0,0.3)';
          if (!wall(tx - 1, ty)) x.fillRect(tx * TILE, ty * TILE + 4, 1, TILE - 4);
          if (!wall(tx + 1, ty)) x.fillRect(tx * TILE + TILE - 1, ty * TILE + 4, 1, TILE - 4);
        }
        continue;
      }
      x.drawImage(this.tiles.floorCanvas(t, v), tx * TILE, ty * TILE);
      this.blendGround(x, L, tx, ty, t);
      // Ambient Occlusion an Wänden
      const px = tx * TILE, py = ty * TILE;
      if (wall(tx, ty - 1)) { const g = x.createLinearGradient(0, py, 0, py + 12); g.addColorStop(0, 'rgba(6,8,16,0.62)'); g.addColorStop(1, 'rgba(6,8,16,0)'); x.fillStyle = g; x.fillRect(px, py, TILE, 12); }
      if (wall(tx - 1, ty)) { const g = x.createLinearGradient(px, 0, px + 7, 0); g.addColorStop(0, 'rgba(6,8,16,0.4)'); g.addColorStop(1, 'rgba(6,8,16,0)'); x.fillStyle = g; x.fillRect(px, py, 7, TILE); }
      if (wall(tx + 1, ty)) { const g = x.createLinearGradient(px + TILE, 0, px + TILE - 7, 0); g.addColorStop(0, 'rgba(6,8,16,0.4)'); g.addColorStop(1, 'rgba(6,8,16,0)'); x.fillStyle = g; x.fillRect(px + TILE - 7, py, 7, TILE); }
      if (wall(tx, ty + 1)) { const g = x.createLinearGradient(0, py + TILE, 0, py + TILE - 5); g.addColorStop(0, 'rgba(6,8,16,0.35)'); g.addColorStop(1, 'rgba(6,8,16,0)'); x.fillStyle = g; x.fillRect(px, py + TILE - 5, TILE, 5); }
      // Überwuchs an Rändern zu Gras
      if (t !== T.GRAS && t !== T.TREPPE_AB && t !== T.TREPPE_AUF) {
        for (const [dx, dy] of [[0, -1], [1, 0], [0, 1], [-1, 0]]) {
          if (L.tileAt(tx + dx, ty + dy) !== T.GRAS) continue;
          for (let k = 0; k < 4; k++) {
            const r = hash2(tx * 7 + k, ty * 13 + dx, 77), r2 = hash2(tx + k, ty * 3 + dy, 78);
            const bx = dx === 0 ? r * TILE : dx > 0 ? TILE - 1 - r * 5 : r * 5;
            const by = dy === 0 ? r2 * TILE : dy > 0 ? TILE - 1 - r2 * 5 : r2 * 5;
            x.fillStyle = ['#3a6a2e', '#4f8a3a', '#6aa84a'][k % 3]; x.fillRect(px + Math.floor(bx), py + Math.floor(by) - 1, 1, 2 + (k % 2));
          }
        }
      }
    }
    this.softVariation(L, c, x);
    this.bake = c; this.bakeCtx = x;
  }
  /** Weiche Übergänge zwischen natürlichen Bodentypen (Gras frisst sich in Asphalt etc.) mit organischer Kante. */
  blendGround(x, L, tx, ty, t) {
    const prio = { [T.ASPHALT]: 1, [T.BETON]: 1, [T.ERDE]: 2, [T.GRAS]: 3 };
    if (!prio[t]) return;
    const S = TILE;
    for (const [dx, dy] of [[0, -1], [1, 0], [0, 1], [-1, 0]]) {
      const n = L.tileAt(tx + dx, ty + dy);
      if (!prio[n] || n === t || !(prio[n] > prio[t] || (prio[n] === prio[t] && n > t))) continue;
      const m = document.createElement('canvas'); m.width = m.height = S;
      const mx = m.getContext('2d'), img = mx.createImageData(S, S);
      for (let py = 0; py < S; py++) for (let px = 0; px < S; px++) {
        const e = dx > 0 ? S - 1 - px : dx < 0 ? px : dy > 0 ? S - 1 - py : py;
        const along = dx !== 0 ? ty * S + py : tx * S + px;
        const thr = 3 + vnoise(along, 7 + (dx + 2) * 3, 9, 21) * 9 + vnoise(along, 3, 3, 22) * 3;
        if (e < thr) img.data[(py * S + px) * 4 + 3] = 255;
      }
      mx.putImageData(img, 0, 0);
      const tmp = document.createElement('canvas'); tmp.width = tmp.height = S;
      const tc = tmp.getContext('2d');
      tc.drawImage(this.tiles.floorCanvas(n, L.variant[(ty + dy) * L.w + tx + dx]), 0, 0);
      tc.globalCompositeOperation = 'destination-in'; tc.drawImage(m, 0, 0);
      x.drawImage(tmp, tx * S, ty * S);
    }
  }
  /** Großflächige weiche Hell/Dunkel-Variation über der ganzen Karte: bricht Kachelwiederholung und Raster auf. */
  softVariation(L, c, x) {
    const lo = document.createElement('canvas'); lo.width = L.w * 2; lo.height = L.h * 2;
    const lx = lo.getContext('2d'), img = lx.createImageData(lo.width, lo.height);
    for (let y = 0; y < lo.height; y++) for (let px = 0; px < lo.width; px++) {
      const n = vnoise(px, y, 9, L.seed & 255) * 0.65 + vnoise(px, y, 4, (L.seed >> 3) & 255) * 0.35;
      const g = Math.max(0, Math.min(255, 128 + (n - 0.5) * 300)), o = (y * lo.width + px) * 4;
      img.data[o] = g; img.data[o + 1] = g; img.data[o + 2] = g; img.data[o + 3] = 255;
    }
    lx.putImageData(img, 0, 0);
    x.save(); x.imageSmoothingEnabled = true; x.imageSmoothingQuality = 'high';
    x.globalCompositeOperation = 'soft-light'; x.globalAlpha = 0.75;
    x.drawImage(lo, 0, 0, c.width, c.height);
    x.restore(); x.imageSmoothingEnabled = false;
  }
  /** Dauerhafte Spuren (Blut, Schrott) in die gebackene Ebene stempeln. */
  stamp(kind, tx, ty) {
    const x = this.bakeCtx; if (!x) return;
    const px = tx * TILE + 16, py = ty * TILE + 20;
    const b = new PixelBuffer(32, 32);
    const col = kind === 'robot' ? [['#10121a', 200], ['#2a2e3a', 230]] : [['#4a0c10', 210], ['#7a1418', 220]];
    for (let i = 0; i < 70; i++) { const a = Math.random() * 6.28, r = Math.random() * Math.random() * 11; b.set(16 + Math.cos(a) * r, 16 + Math.sin(a) * r * 0.6, col[i % 2][0], col[i % 2][1]); }
    if (kind === 'robot') for (let i = 0; i < 7; i++) { const c = ['#8a94a4', '#5a6272', '#b4602a', '#3a4252'][i % 4]; const sx = 16 + (Math.random() - 0.5) * 20, sy = 16 + (Math.random() - 0.5) * 10; b.rect(sx, sy, 1 + (i % 3), 1 + ((i + 1) % 2), c); b.set(sx + 1, sy - 1, '#d8dce6'); }
    else for (let i = 0; i < 12; i++) b.set(16 + (Math.random() - 0.5) * 22, 16 + (Math.random() - 0.5) * 12, '#a02020', 200);
    x.drawImage(b.toCanvas(), px - 16, py - 16);
  }

  // ---------------------------------------------------------------- Views / Events
  viewOf(a) {
    let v = this.views.get(a);
    if (!v) { v = { a, px: a.x * TILE, py: a.y * TILE, queue: [], cur: null, lunge: null, flash: 0, alert: 0, walk: 0, phase: Math.random() * 6, hp: a.hp, fade: 1 }; this.views.set(a, v); }
    return v;
  }
  onMove({ actor, from, to, fast }) {
    const v = this.viewOf(actor);
    const L = this.level;
    const vis = L && (L.visible[from.y * L.w + from.x] || L.visible[to.y * L.w + to.x] || actor.kind === 'player');
    if (!vis) { v.queue.length = 0; v.cur = null; v.px = to.x * TILE; v.py = to.y * TILE; return; }
    v.queue.push({ fx: from.x * TILE, fy: from.y * TILE, tx: to.x * TILE, ty: to.y * TILE, t: 0, dur: fast ? 0.09 : 0.13 });
    if (v.queue.length > 4) { const s = v.queue.shift(); v.queue.forEach((q) => (q.dur = 0.05)); }
    if (actor.kind === 'player' || L.visible[to.y * L.w + to.x]) this.footstep(actor, to);
  }
  footstep(actor, to) {
    if (actor.flying) return;
    const px = (to.x + 0.5) * TILE, py = (to.y + 0.9) * TILE;
    if (Math.random() < 0.6) this.particles.add({ x: px + (Math.random() - 0.5) * 6, y: py, vx: (Math.random() - 0.5) * 8, vy: -8, life: 0.4, color: '#8a8a94', size: 1, g: 0 });
  }
  onAttack({ attacker, target, kind, projectile, element }) {
    const v = this.viewOf(attacker);
    const tx = target.x ?? target.x, ty = target.y;
    const dx = Math.sign(tx - attacker.x), dy = Math.sign(ty - attacker.y);
    v.lunge = { dx, dy, t: 0, dur: 0.16, ranged: kind !== 'melee' };
    v.faceAttack = true;
    if (tx !== attacker.x) attacker.facing = tx > attacker.x ? 1 : -1;
    if (projectile || kind === 'ranged') {
      const dd = Math.max(Math.abs(tx - attacker.x), Math.abs(ty - attacker.y));
      const dur = Math.max(0.07, dd * 0.02);
      this.projectiles.push({ kind: projectile || 'bullet', fx: (attacker.x + 0.5) * TILE + attacker.facing * 6, fy: (attacker.y + 0.45) * TILE, tx: (tx + 0.5) * TILE, ty: (ty + 0.45) * TILE, t: 0, dur, element: element || attacker.element });
      if (target.id !== undefined) this.hitDelay.set(`${attacker.id}:${target.id}`, dur);
      const px = (attacker.x + 0.5) * TILE + attacker.facing * 8, py = (attacker.y + 0.45) * TILE;
      if ((projectile || 'bullet') !== 'zap') { this.particles.burst(px, py, 5, { color: ['#ffd070', '#fff'], glow: true, speed: 60, spread: 0.8, angle: Math.atan2(ty - attacker.y, tx - attacker.x), life: 0.15, g: 0 }); this.flashLight(px, py, '#ffd070', 3, 0.7, 0.1); }
    }
  }
  spawnProjectile({ from, to, kind, element }) {
    const dd = Math.max(Math.abs(to.x - from.x), Math.abs(to.y - from.y));
    this.projectiles.push({ kind, fx: (from.x + 0.5) * TILE, fy: (from.y + 0.45) * TILE, tx: (to.x + 0.5) * TILE, ty: (to.y + 0.45) * TILE, t: 0, dur: kind === 'grenade' ? 0.28 : Math.max(0.07, dd * 0.02), element });
  }
  addFloat(tx, ty, text, color = '#fff', delay = 0, big = false) {
    const same = this.floats.filter((f) => Math.abs(f.tx - tx) < 1 && Math.abs(f.ty - ty) < 1 && f.t < 0.5).length;
    this.floats.push({ tx, ty, text, color, t: -delay, life: 1.1, big, off: same * 9 });
  }
  onHit({ source, target, dmg, absorbed, crit, element, dot, delay }) {
    const d = (delay || 0) + (source ? (this.hitDelay.get(`${source.id}:${target.id}`) || 0) : 0);
    if (source) this.hitDelay.delete(`${source.id}:${target.id}`);
    const v = this.viewOf(target);
    const px = (target.x + 0.5) * TILE, py = (target.y + 0.45) * TILE;
    const col = element === 'elektro' ? '#7fe8ff' : element === 'feuer' ? '#ffa04a' : element === 'gift' ? '#8aff90' : element === 'blutung' ? '#ff5a5a' : target.kind === 'player' ? '#ff6a6a' : '#ffffff';
    const txt = absorbed >= dmg ? 'Schild' : `${dmg - (absorbed || 0)}${crit ? '!' : ''}`;
    this.addFloat(target.x, target.y, txt, crit ? '#ffd24a' : col, d, crit);
    setTimeout(() => {
      v.flash = 0.16;
      const robot = target.robot;
      const pal = dot ? ELEM_COLOR[element] || ELEM_COLOR.physisch : robot ? ['#ffd070', '#fff2a0', '#8a94a4', '#ff8a2a'] : ELEM_COLOR.blutung;
      this.particles.burst(px, py, crit ? 18 : 9, { color: element === 'physisch' || !ELEM_COLOR[element] ? pal : [...ELEM_COLOR[element], ...(robot ? [] : ELEM_COLOR.blutung)], glow: robot || (element && element !== 'physisch'), speed: crit ? 110 : 75, up: 25, life: 0.45 });
      if (target.kind === 'player') { this.hurtFlash = Math.min(1, 0.4 + dmg / target.maxHp * 2); this.shake = Math.max(this.shake, 2 + dmg / target.maxHp * 10); }
      else this.shake = Math.max(this.shake, crit ? 4 : 1.2);
      if (element === 'elektro') this.flashLight(px, py, '#6fe8ff', 3.5, 0.8, 0.14);
      if (element === 'feuer') this.flashLight(px, py, '#ff8a2a', 3.5, 0.7, 0.2);
    }, d * 1000);
  }
  onDeath({ actor, killer }) {
    const v = this.viewOf(actor);
    if (actor.kind === 'player') return;
    this.ghosts.push({ v, a: actor, t: 0, dur: 0.5 });
    const px = (actor.x + 0.5) * TILE, py = (actor.y + 0.5) * TILE;
    if (actor.robot) {
      this.particles.burst(px, py, 34, { color: ['#ffd070', '#fff2a0', '#8a94a4', '#ff8a2a', '#3fe0ff'], glow: true, speed: 120, up: 60, life: 0.7 });
      this.flashLight(px, py, '#ffb04a', 5, 0.9, 0.3);
    } else this.particles.burst(px, py, 26, { color: ELEM_COLOR.blutung, speed: 90, up: 40, life: 0.6, size: 2 });
    this.shake = Math.max(this.shake, actor.boss ? 12 : 2.5);
    this.stamp(actor.robot ? 'robot' : 'blood', actor.x, actor.y);
    this.views.delete(actor);
  }
  onSmash({ prop }) {
    const px = (prop.x + 0.5) * TILE, py = (prop.y + 0.6) * TILE;
    this.particles.burst(px, py, 20, { color: ['#8a6a3a', '#6a4a2a', '#c8a060', '#8a94a4'], speed: 90, up: 50, life: 0.6, size: 2 });
    this.shake = Math.max(this.shake, 1.5);
  }
  flashLight(px, py, color, r, intensity, life) { this.flashLights.push({ px, py, sprite: this.genericLight(color, r), intensity, t: 0, life }); }
  tilesPx(tiles) { return tiles.map((t) => ({ x: (t.x + 0.5) * TILE, y: (t.y + 0.5) * TILE })); }
  onFx(e) {
    const dl = (e.delay || 0) * 1000;
    const run = (fn) => (dl ? setTimeout(fn, dl) : fn());
    switch (e.name) {
      case 'blast': run(() => {
        const c = ELEM_COLOR[e.element] || ELEM_COLOR.physisch;
        let cx = 0, cy = 0; for (const t of e.tiles) { cx += t.x; cy += t.y; } cx = (cx / e.tiles.length + 0.5) * TILE; cy = (cy / e.tiles.length + 0.5) * TILE;
        for (const t of e.tiles) { const px = (t.x + 0.5) * TILE, py = (t.y + 0.5) * TILE; this.particles.burst(px, py, 5, { color: c, glow: true, speed: 70, up: 30, life: 0.5 }); this.rings.push({ x: px, y: py, t: -Math.random() * 0.05, dur: 0.35, r: 14, color: c[0] }); }
        this.flashLight(cx, cy, c[0], 6, 1, 0.35); this.shake = Math.max(this.shake, 4);
      }); break;
      case 'shot': run(() => {
        const t = e.tiles[0]; const px = (t.x + 0.5) * TILE, py = (t.y + 0.5) * TILE;
        this.projectiles.push({ kind: e.element === 'elektro' ? 'plasma' : 'bullet', fx: (e.from.x + 0.5) * TILE, fy: (e.from.y + 0.45) * TILE, tx: px, ty: py, t: 0, dur: 0.1, element: e.element });
        this.particles.burst(px, py, 8, { color: ['#ffd070', '#fff', '#8a94a4'], glow: true, speed: 70, life: 0.3 });
      }); break;
      case 'heal': { const px = (e.x + 0.5) * TILE, py = (e.y + 0.5) * TILE; for (let i = 0; i < 12; i++) this.particles.add({ x: px + (Math.random() - 0.5) * 16, y: py + 8, vx: 0, vy: -24 - Math.random() * 20, life: 0.9, color: ['#7fe08a', '#c8ffd0', '#fff'][i % 3], glow: true, g: 0, size: i % 4 === 0 ? 2 : 1, delay: Math.random() * 0.3 }); this.flashLight(px, py, '#7fe08a', 4, 0.6, 0.6); break; }
      case 'buff': { const px = (e.x + 0.5) * TILE, py = (e.y + 0.5) * TILE; this.rings.push({ x: px, y: py + 8, t: 0, dur: 0.5, r: 16, color: e.color || '#fff' }); this.particles.burst(px, py, 14, { color: [e.color || '#fff', '#fff'], glow: true, speed: 50, up: 30, life: 0.7 }); this.flashLight(px, py, e.color || '#fff', 4, 0.6, 0.5); break; }
      case 'whirl': { const px = (e.x + 0.5) * TILE, py = (e.y + 0.5) * TILE; this.rings.push({ x: px, y: py, t: 0, dur: 0.3, r: 26, color: '#e8eef6' }); this.particles.burst(px, py, 18, { color: ['#e8eef6', '#aab4c4'], speed: 110, life: 0.3, g: 0 }); break; }
      case 'emp': { const px = (e.x + 0.5) * TILE, py = (e.y + 0.5) * TILE; for (let i = 0; i < 3; i++) this.rings.push({ x: px, y: py, t: -i * 0.08, dur: 0.5, r: (e.r + 0.5) * TILE, color: '#7fe8ff' }); this.flashLight(px, py, '#7fe8ff', 6, 1, 0.5); this.shake = Math.max(this.shake, 3); break; }
      case 'blink': { const px = (e.x + 0.5) * TILE, py = (e.y + 0.5) * TILE; this.particles.burst(px, py, 20, { color: ['#a8e8ff', '#fff', '#3fe0ff'], glow: true, speed: 70, up: 40, life: 0.5 }); this.flashLight(px, py, '#a8e8ff', 4, 0.8, 0.3); break; }
      case 'dust': { const px = (e.x + 0.5) * TILE, py = (e.y + 0.8) * TILE; this.particles.burst(px, py, 12, { color: ['#8a8a94', '#6a6a74'], speed: 40, up: 10, life: 0.5, g: 0 }); break; }
      case 'spawn': { const px = (e.x + 0.5) * TILE, py = (e.y + 0.5) * TILE; this.particles.burst(px, py, 16, { color: ['#3fe0ff', '#fff'], glow: true, speed: 60, life: 0.5 }); this.flashLight(px, py, '#3fe0ff', 4, 0.8, 0.4); break; }
      case 'roar': { const px = (e.x + 0.5) * TILE, py = (e.y + 0.5) * TILE; this.rings.push({ x: px, y: py, t: 0, dur: 0.6, r: 80, color: '#ff4a3a' }); this.shake = Math.max(this.shake, 8); break; }
    }
  }

  // ---------------------------------------------------------------- Update
  update(dt) {
    this.time += dt;
    const L = this.level; if (!L) return;
    const p = this.game.player;
    // Views animieren
    for (const [a, v] of this.views) {
      if (!v.cur && v.queue.length) v.cur = v.queue.shift();
      if (v.cur) {
        const c = v.cur; c.t += dt * (1 + v.queue.length * 0.8);
        const k = Math.min(1, c.t / c.dur), e = k * k * (3 - 2 * k);
        v.px = c.fx + (c.tx - c.fx) * e; v.py = c.fy + (c.ty - c.fy) * e;
        v.walk += dt;
        if (k >= 1) { v.px = c.tx; v.py = c.ty; v.cur = null; }
      } else if (!v.queue.length) { v.px = a.x * TILE; v.py = a.y * TILE; }
      if (v.lunge) { v.lunge.t += dt; if (v.lunge.t >= v.lunge.dur) v.lunge = null; }
      if (v.flash > 0) v.flash -= dt;
      if (v.alert > 0) v.alert -= dt;
    }
    for (const g of this.ghosts) g.t += dt;
    this.ghosts = this.ghosts.filter((g) => g.t < g.dur);
    for (const f of this.floats) f.t += dt;
    this.floats = this.floats.filter((f) => f.t < f.life);
    for (const b of this.barks) b.t += dt;
    this.barks = this.barks.filter((b) => b.t < b.life);
    for (const pr of this.projectiles) pr.t += dt;
    this.projectiles = this.projectiles.filter((pr) => pr.t < pr.dur + 0.12);
    for (const r of this.rings) r.t += dt;
    this.rings = this.rings.filter((r) => r.t < r.dur);
    for (const f of this.flashLights) f.t += dt;
    this.flashLights = this.flashLights.filter((f) => f.t < f.life);
    this.particles.update(dt);
    this.shake = Math.max(0, this.shake - dt * 22);
    this.hurtFlash = Math.max(0, this.hurtFlash - dt * 2.2);
    if (this.flash > 0) this.flash = Math.max(0, this.flash - dt * 1.5);
    this.lightning = Math.max(0, this.lightning - dt * 2.5);
    if (this.amb.flash && Math.random() < dt * 0.04) { this.lightning = 1; if (Math.random() < 0.5) setTimeout(() => (this.lightning = 0.8), 140); this.game.emit('sfx', 'thunder'); }
    // Kamera
    const pv = this.viewOf(p);
    this.cam.tx = pv.px + TILE / 2 - this.vw / 2; this.cam.ty = pv.py + TILE / 2 - this.vh / 2 - 8;
    const maxX = L.w * TILE - this.vw, maxY = L.h * TILE - this.vh;
    this.cam.tx = maxX < 0 ? maxX / 2 : Math.max(-TILE, Math.min(maxX + TILE, this.cam.tx));
    this.cam.ty = maxY < 0 ? maxY / 2 : Math.max(-TILE, Math.min(maxY + TILE, this.cam.ty));
    const k = 1 - Math.pow(0.0005, dt);
    this.cam.x += (this.cam.tx - this.cam.x) * k; this.cam.y += (this.cam.ty - this.cam.y) * k;
    // Nebel der Sicht
    let changed = false;
    for (let i = 0; i < this.fogA.length; i++) {
      const target = L.visible[i] ? 0 : L.explored[i] ? 0.58 : 1;
      const cur = this.fogA[i];
      if (cur !== target) { const d = target - cur; const s = dt * (d < 0 ? 7 : 3.5); this.fogA[i] = Math.abs(d) <= s ? target : cur + Math.sign(d) * s; changed = true; }
    }
    if (changed || this.fogDirty) this.updateFogMask();
    // Umgebungspartikel
    this.ambientParticles(dt);
  }
  updateFogMask() {
    const L = this.level; this.fogDirty = false;
    const x = this.fogMask.getContext('2d');
    const img = x.createImageData(L.w, L.h);
    for (let i = 0; i < this.fogA.length; i++) { const a = this.fogA[i]; img.data[i * 4] = 4; img.data[i * 4 + 1] = 6; img.data[i * 4 + 2] = 12; img.data[i * 4 + 3] = Math.round(a * 255); }
    x.putImageData(img, 0, 0);
    const bx = this.fogBig.getContext('2d');
    bx.clearRect(0, 0, this.fogBig.width, this.fogBig.height);
    bx.imageSmoothingEnabled = true; bx.filter = 'blur(2.2px)';
    bx.drawImage(this.fogMask, 0, 0, this.fogBig.width, this.fogBig.height);
    bx.filter = 'none';
  }
  ambientParticles(dt) {
    const L = this.level, cx = this.cam.x, cy = this.cam.y;
    const rnd = Math.random;
    for (const pr of L.props) {
      if (pr.dead || !L.visible[pr.y * L.w + pr.x]) continue;
      const px = (pr.x + 0.5) * TILE, py = (pr.y + 0.5) * TILE;
      if ((pr.type === 'tonnenfeuer' || pr.type === 'lagerfeuer') && rnd() < dt * 14) this.particles.add({ x: px + (rnd() - 0.5) * 10, y: py + 2, vx: (rnd() - 0.5) * 10, vy: -30 - rnd() * 24, life: 0.9 + rnd() * 0.6, color: ['#ffb04a', '#ff7a2a', '#ffe08a'][Math.floor(rnd() * 3)], glow: true, g: 0, drag: 0.4 });
      if (pr.type === 'tonnenfeuer' && rnd() < dt * 3) this.particles.add({ x: px, y: py - 6, vx: 4, vy: -18, life: 1.8, color: '#3a3a44', size: 2, g: 0, drag: 0.2, shrink: false });
      if (pr.type === 'rohr' && rnd() < dt * 5) this.particles.add({ x: px + 8, y: py - 4, vx: (rnd() - 0.5) * 6, vy: -16, life: 1.2, color: '#c8d0dc', size: 2, g: 0, drag: 0.5 });
      if ((pr.type === 'terminal' || pr.type === 'konsole') && rnd() < dt * 0.8) this.particles.add({ x: px + (rnd() - 0.5) * 10, y: py - 4, vx: 0, vy: -8, life: 0.4, color: '#3fe0ff', glow: true, g: 0 });
    }
    // Funken an Wandlampen / Staub im Licht
    if (rnd() < dt * 6) { const x = cx + rnd() * this.vw, y = cy + rnd() * this.vh; const tx = Math.floor(x / TILE), ty = Math.floor(y / TILE); if (L.inBounds(tx, ty) && L.visible[ty * L.w + tx]) this.particles.add({ x, y, vx: (rnd() - 0.5) * 6, vy: -3 - rnd() * 4, life: 2.5, color: '#c8d0e0', glow: true, g: 0, drag: 0.1, size: 1 }); }
    if (this.amb.rain && rnd() < dt * 20) { const x = cx + rnd() * this.vw, y = cy + rnd() * this.vh; const tx = Math.floor(x / TILE), ty = Math.floor(y / TILE); if (L.inBounds(tx, ty) && L.visible[ty * L.w + tx] && !L.isWall(tx, ty)) this.rings.push({ x, y, t: 0, dur: 0.4, r: 4, color: '#8ab0d8', thin: true }); }
  }

  // ---------------------------------------------------------------- Sprites
  frames(a) {
    if (a.kind === 'player') {
      const eq = a.equipment; const look = CLASSES[a.classId].look; const key = heroKey(look, eq);
      if (!this.heroCache.has(key)) { if (this.heroCache.size > 12) this.heroCache.clear(); this.heroCache.set(key, buildActorFrames('hero', heroSpec(look, eq))); }
      return this.heroCache.get(key);
    }
    const k = a.sprite;
    if (!this.sprites.has(k)) this.sprites.set(k, buildActorFrames(k));
    return this.sprites.get(k);
  }
  floorIcon(item) {
    const k = item.icon || 'scrap';
    return iconCanvas(k, 'item');
  }

  // ---------------------------------------------------------------- Zeichnen
  draw() {
    const L = this.level; if (!L) return;
    const { sctx: x, vw, vh } = this;
    const sh = this.shake;
    const camX = Math.round(this.cam.x + (sh ? (Math.random() - 0.5) * sh : 0)), camY = Math.round(this.cam.y + (sh ? (Math.random() - 0.5) * sh : 0));
    this.camPx = { x: camX, y: camY };
    x.globalCompositeOperation = 'source-over'; x.globalAlpha = 1;
    x.fillStyle = '#05060a'; x.fillRect(0, 0, vw, vh);
    x.drawImage(this.bake, -camX, -camY);
    const tx0 = Math.max(0, Math.floor(camX / TILE) - 1), ty0 = Math.max(0, Math.floor(camY / TILE) - 1), tx1 = Math.min(L.w - 1, Math.ceil((camX + vw) / TILE) + 1), ty1 = Math.min(L.h - 1, Math.ceil((camY + vh) / TILE) + 3);
    const inView = (tx, ty) => tx >= tx0 && tx <= tx1 && ty >= ty0 && ty <= ty1;
    const vis = (tx, ty) => L.visible[ty * L.w + tx] === 1;
    const expl = (tx, ty) => L.explored[ty * L.w + tx] === 1;

    // --- Bodendekor, Bodenobjekte
    for (const pr of L.props) {
      if (pr.dead || !inView(pr.x, pr.y) || !expl(pr.x, pr.y)) continue;
      const art = this.props.get(pr.type, pr.id);
      if (art.ground) this.drawProp(x, pr, art, camX, camY);
    }
    for (const g of L.items) {
      if (!inView(g.x, g.y) || !expl(g.x, g.y)) continue;
      this.drawGroundItem(x, g, camX, camY, vis(g.x, g.y));
    }
    // --- Gefahrenzonen
    this.drawDanger(x, L, camX, camY);
    // --- Overlays (Ziele, Pfad)
    this.drawOverlays(x, camX, camY);
    // --- Entitäten nach Tiefe sortiert
    const list = [];
    for (const pr of L.props) { if (pr.dead || !inView(pr.x, pr.y) || !expl(pr.x, pr.y)) continue; const art = this.props.get(pr.type, pr.id); if (!art.ground) list.push({ y: pr.y * TILE + 16, pr, art }); }
    for (const a of L.actors) {
      if (!a.alive && a.kind !== 'player') continue;
      const v = this.viewOf(a);
      const tx = Math.round(v.px / TILE), ty = Math.round(v.py / TILE);
      if (a.kind === 'enemy' && !(vis(a.x, a.y) || vis(tx, ty))) continue;
      if (a.kind === 'npc' && !expl(a.x, a.y)) continue;
      list.push({ y: v.py + 16, a, v });
    }
    for (const g of this.ghosts) list.push({ y: g.v.py + 16, ghost: g });
    list.sort((p, q) => p.y - q.y);
    for (const e of list) {
      if (e.pr) this.drawProp(x, e.pr, e.art, camX, camY);
      else if (e.ghost) this.drawGhost(x, e.ghost, camX, camY);
      else this.drawActor(x, e.a, e.v, camX, camY);
    }
    // LEDs der Serverwände
    for (const l of this.leds) {
      const tx = Math.floor(l.x / TILE), ty = Math.floor(l.y / TILE);
      if (!inView(tx, ty) || !expl(tx, ty)) continue;
      const on = Math.sin(this.time * (2 + l.ph * 5) + l.ph * 40) > 0.1;
      if (!on) continue;
      x.fillStyle = l.ph < 0.5 ? '#2fe0ff' : l.ph < 0.85 ? '#4aff8a' : '#ff5a3a';
      x.fillRect(l.x - camX, l.y - camY, 1, 1);
    }
    this.drawProjectiles(x, camX, camY);
    this.particles.draw(x, camX, camY, null);
    // --- Licht
    this.drawLighting(x, camX, camY);
    // --- Nebel/Sicht
    x.globalCompositeOperation = 'source-over';
    x.imageSmoothingEnabled = true;
    x.drawImage(this.fogBig, camX / 8, camY / 8, vw / 8, vh / 8, 0, 0, vw, vh);
    x.imageSmoothingEnabled = false;
    // --- Glow-Ebene (leuchtende Pixel)
    this.drawGlow(x, L, camX, camY, inView, vis, expl);
    // --- Wetter
    this.drawWeather(x, camX, camY);
    // --- UI in der Welt (Balken, Zahlen, Sprechblasen)
    this.drawWorldUI(x, L, camX, camY, vis);
    // --- Vignette & Treffer
    this.drawPost(x);
    // auf Bildschirm
    const out = this.ctx; out.imageSmoothingEnabled = false;
    out.drawImage(this.scene, 0, 0);
  }

  drawProp(x, pr, art, camX, camY) {
    const f = art.fps ? Math.floor(this.time * art.fps + pr.id) % art.frames.length : 0;
    let img = art.frames[f];
    if (pr.type === 'truhe' && pr.opened) img = this.props.get('truhe_open', 0).frames[0];
    const px = pr.x * TILE + 16 - art.w / 2, py = pr.y * TILE + 32 - art.h + (art.ground ? -4 : 0);
    // Schatten
    if (!art.ground) { x.fillStyle = 'rgba(4,6,14,0.38)'; x.beginPath(); x.ellipse(pr.x * TILE + 16 - camX, pr.y * TILE + 28 - camY, Math.min(14, art.w / 2.2), 4, 0, 0, 7); x.fill(); }
    x.drawImage(img, Math.round(px - camX), Math.round(py - camY));
  }
  drawGroundItem(x, g, camX, camY, visible) {
    const it = g.item, px = g.x * TILE - camX, py = g.y * TILE - camY;
    const bob = Math.sin(this.time * 2.5 + g.x * 3 + g.y) * 1.2;
    const rar = it.rarity || 0;
    const colors = ['#c8c8d0', '#7fd16a', '#52a8ff', '#c277ff', '#ff9a2e'];
    if (it.cat === 'gold') { const ic = this.floorIcon({ icon: 'gold' }); x.drawImage(ic, px + 8, py + 10 + bob, 16, 16); return; }
    x.fillStyle = 'rgba(0,0,0,0.3)'; x.beginPath(); x.ellipse(px + 16, py + 26, 7, 2.5, 0, 0, 7); x.fill();
    if (rar > 0) { const gr = x.createRadialGradient(px + 16, py + 20, 1, px + 16, py + 20, 14); gr.addColorStop(0, colors[rar] + 'aa'); gr.addColorStop(1, colors[rar] + '00'); x.fillStyle = gr; x.fillRect(px, py + 4, 32, 28); }
    x.drawImage(this.floorIcon(it), px + 6, py + 6 + bob, 20, 20);
    if (visible && rar > 0 && Math.random() < 0.05) this.particles.add({ x: g.x * TILE + 8 + Math.random() * 16, y: g.y * TILE + 22, vx: 0, vy: -10, life: 0.8, color: colors[rar], glow: true, g: 0 });
  }
  drawActor(x, a, v, camX, camY) {
    const fr = this.frames(a);
    const moving = !!v.cur;
    let name = 'idle0';
    if (v.lunge && v.lunge.t < v.lunge.dur * 0.8) name = 'attack';
    else if (moving) name = Math.floor(v.walk * 8) % 2 ? 'walk1' : 'walk0';
    else name = Math.floor(this.time * 1.8 + v.phase) % 2 ? 'idle1' : 'idle0';
    const f = fr.frames[name];
    let ox = 0, oy = 0;
    if (v.lunge) { const k = Math.sin((v.lunge.t / v.lunge.dur) * Math.PI); const amp = v.lunge.ranged ? -1.5 : 7; ox = v.lunge.dx * amp * k; oy = v.lunge.dy * amp * k * 0.7; }
    const flying = a.flying || a.sprite === 'drone';
    if (flying) oy -= 6 + Math.sin(this.time * 4 + v.phase) * 2;
    const dw = fr.w, dh = fr.h;
    const sx = Math.round(v.px + 16 - dw / 2 + ox - camX), sy = Math.round(v.py + 33 - dh + oy - camY);
    const big = dw > 40;
    x.fillStyle = 'rgba(4,6,14,0.42)'; x.beginPath(); x.ellipse(v.px + 16 + ox * 0.4 - camX, v.py + 28 - camY, big ? 16 : flying ? 7 : 9, big ? 5 : 3.2, 0, 0, 7); x.fill();
    x.save();
    if (a.facing < 0) { x.translate(sx + dw, sy); x.scale(-1, 1); x.drawImage(f.c, 0, 0); }
    else x.drawImage(f.c, sx, sy);
    x.restore();
    if (v.flash > 0) { // weißer Treffer-Blitz
      this.tmp = this.tmp || document.createElement('canvas'); this.tmp.width = dw; this.tmp.height = dh;
      const t = this.tmp.getContext('2d'); t.clearRect(0, 0, dw, dh); t.drawImage(f.c, 0, 0); t.globalCompositeOperation = 'source-atop'; t.fillStyle = '#fff'; t.globalAlpha = Math.min(1, v.flash * 7); t.fillRect(0, 0, dw, dh);
      x.save(); if (a.facing < 0) { x.translate(sx + dw, sy); x.scale(-1, 1); x.drawImage(this.tmp, 0, 0); } else x.drawImage(this.tmp, sx, sy); x.restore();
    }
    // Status-Schimmer
    if (a.statuses && a.statuses.length) {
      for (const s of a.statuses) {
        if (s.id === 'brennen' && Math.random() < 0.3) this.particles.add({ x: v.px + 16 + (Math.random() - 0.5) * 10, y: v.py + 18, vx: 0, vy: -26, life: 0.5, color: ['#ff8a2a', '#ffd24a'][Math.floor(Math.random() * 2)], glow: true, g: 0 });
        if (s.id === 'betaeubt' && Math.random() < 0.2) this.particles.add({ x: v.px + 16 + Math.cos(this.time * 8) * 6, y: v.py + 4, vx: 0, vy: 0, life: 0.3, color: '#ffe36b', glow: true, g: 0 });
        if (s.id === 'schild') { x.strokeStyle = 'rgba(80,220,255,0.55)'; x.lineWidth = 1; x.beginPath(); x.ellipse(v.px + 16 - camX, v.py + 17 - camY, 11, 14, 0, 0, 7); x.stroke(); }
        if (s.id === 'virus' && Math.random() < 0.25) this.particles.add({ x: v.px + 16 + (Math.random() - 0.5) * 12, y: v.py + 14 + Math.random() * 10, vx: 0, vy: -6, life: 0.5, color: '#6bf0b0', glow: true, g: 0 });
      }
    }
    v.drawn = { sx, sy, dw, dh };
  }
  drawGhost(x, g, camX, camY) {
    const a = g.a, v = g.v, fr = this.frames(a), f = fr.frames.attack;
    const k = g.t / g.dur, dw = fr.w, dh = fr.h;
    const sx = Math.round(v.px + 16 - dw / 2 - camX), sy = Math.round(v.py + 33 - dh - camY);
    x.save(); x.globalAlpha = 1 - k;
    const sq = 1 - k * 0.55;
    x.translate(sx + dw / 2, sy + dh); x.scale(a.facing < 0 ? -1 : 1, sq); x.drawImage(f.c, -dw / 2, -dh);
    if (k < 0.45) { x.globalCompositeOperation = 'lighter'; x.globalAlpha = (0.45 - k) * 2; x.drawImage(f.c, -dw / 2, -dh); }
    x.restore();
  }
  drawDanger(x, L, camX, camY) {
    const pulse = 0.55 + 0.35 * Math.sin(this.time * 8);
    for (const a of L.actors) {
      if (a.kind !== 'enemy' || !a.pending || !a.alive) continue;
      if (!L.visible[a.y * L.w + a.x]) continue;
      const tiles = a.pending.tiles;
      for (const t of tiles) {
        if (!L.inBounds(t.x, t.y) || L.isWall(t.x, t.y)) continue;
        const px = t.x * TILE - camX, py = t.y * TILE - camY;
        x.fillStyle = `rgba(255,40,30,${0.2 * pulse})`; x.fillRect(px + 1, py + 1, TILE - 2, TILE - 2);
        x.fillStyle = x.createPattern(this.hatch, 'repeat'); x.globalAlpha = pulse; x.fillRect(px + 1, py + 1, TILE - 2, TILE - 2); x.globalAlpha = 1;
        x.strokeStyle = `rgba(255,70,50,${0.55 + 0.4 * pulse})`; x.lineWidth = 1; x.strokeRect(px + 1.5, py + 1.5, TILE - 3, TILE - 3);
      }
      if (a.pending.kind === 'shot') {
        const t = tiles[0]; x.strokeStyle = `rgba(255,50,40,${0.35 + 0.3 * pulse})`; x.setLineDash([3, 3]); x.beginPath(); x.moveTo((a.x + 0.5) * TILE - camX, (a.y + 0.45) * TILE - camY); x.lineTo((t.x + 0.5) * TILE - camX, (t.y + 0.5) * TILE - camY); x.stroke(); x.setLineDash([]);
      }
    }
  }
  drawOverlays(x, camX, camY) {
    const o = this.overlays;
    const rect = (t, fill, stroke) => { const px = t.x * TILE - camX, py = t.y * TILE - camY; x.fillStyle = fill; x.fillRect(px + 1, py + 1, TILE - 2, TILE - 2); if (stroke) { x.strokeStyle = stroke; x.lineWidth = 1; x.strokeRect(px + 1.5, py + 1.5, TILE - 3, TILE - 3); } };
    for (const t of o.valid) rect(t, 'rgba(80,190,255,0.16)', 'rgba(120,210,255,0.55)');
    for (const t of o.aoe) rect(t, 'rgba(255,170,40,0.25)', 'rgba(255,200,80,0.7)');
    if (o.path.length) {
      for (let i = 0; i < o.path.length; i++) { const t = o.path[i]; const px = (t.x + 0.5) * TILE - camX, py = (t.y + 0.5) * TILE - camY; x.fillStyle = i === o.path.length - 1 ? 'rgba(255,230,120,0.9)' : 'rgba(255,255,255,0.5)'; x.fillRect(Math.round(px - 1), Math.round(py - 1), i === o.path.length - 1 ? 4 : 2, i === o.path.length - 1 ? 4 : 2); }
    }
    if (o.hover) { const px = o.hover.x * TILE - camX, py = o.hover.y * TILE - camY; const p = 0.6 + 0.4 * Math.sin(this.time * 6); x.strokeStyle = o.color; x.globalAlpha = p; x.lineWidth = 1; x.strokeRect(px + 0.5, py + 0.5, TILE - 1, TILE - 1); x.globalAlpha = 1; for (const [cx, cy] of [[0, 0], [1, 0], [0, 1], [1, 1]]) { x.fillStyle = o.color; x.fillRect(px + cx * (TILE - 3), py + cy * (TILE - 3), 3, 3); } }
  }
  drawProjectiles(x, camX, camY) {
    for (const p of this.projectiles) {
      const k = Math.min(1, p.t / p.dur);
      const cx = p.fx + (p.tx - p.fx) * k, cy = p.fy + (p.ty - p.fy) * k;
      if (p.kind === 'zap' || p.kind === 'plasma') {
        const life = 1 - Math.max(0, (p.t - p.dur)) / 0.12;
        x.globalCompositeOperation = 'lighter';
        const n = 7, seed = Math.floor(this.time * 30);
        for (let pass = 0; pass < 2; pass++) {
          x.strokeStyle = pass ? '#e8ffff' : p.kind === 'plasma' ? 'rgba(255,90,60,0.8)' : 'rgba(63,224,255,0.8)'; x.lineWidth = pass ? 1 : 3; x.globalAlpha = life;
          x.beginPath(); x.moveTo(p.fx - camX, p.fy - camY);
          for (let i = 1; i < n; i++) { const t = i / n; const j = (hash2(i, seed, pass + 3) - 0.5) * 8 * Math.sin(t * Math.PI); x.lineTo(p.fx + (p.tx - p.fx) * Math.min(t, k) - camX + j, p.fy + (p.ty - p.fy) * Math.min(t, k) - camY + j * 0.6); }
          x.lineTo(cx - camX, cy - camY); x.stroke();
        }
        x.globalCompositeOperation = 'source-over'; x.globalAlpha = 1;
        if (Math.random() < 0.5) this.particles.add({ x: cx, y: cy, vx: (Math.random() - 0.5) * 40, vy: (Math.random() - 0.5) * 40, life: 0.2, color: '#9ae8ff', glow: true, g: 0 });
      } else if (p.kind === 'bullet') {
        const k0 = Math.max(0, k - 0.25), bx = p.fx + (p.tx - p.fx) * k0, by = p.fy + (p.ty - p.fy) * k0;
        x.strokeStyle = '#fff4c0'; x.lineWidth = 1; x.beginPath(); x.moveTo(bx - camX, by - camY); x.lineTo(cx - camX, cy - camY); x.stroke();
        x.fillStyle = '#ffd070'; x.fillRect(Math.round(cx - camX - 1), Math.round(cy - camY - 1), 2, 2);
      } else if (p.kind === 'bolt') {
        const ang = Math.atan2(p.ty - p.fy, p.tx - p.fx); x.save(); x.translate(cx - camX, cy - camY); x.rotate(ang); x.fillStyle = '#c8b090'; x.fillRect(-6, -0.5, 8, 1); x.fillStyle = '#e8eef6'; x.fillRect(2, -1, 2, 2); x.restore();
      } else if (p.kind === 'grenade') {
        const arc = Math.sin(k * Math.PI) * 18; x.fillStyle = '#4a5a40'; x.fillRect(Math.round(cx - camX - 2), Math.round(cy - camY - 2 - arc), 4, 4); x.fillStyle = '#ffd24a'; x.fillRect(Math.round(cx - camX), Math.round(cy - camY - 3 - arc), 1, 1);
      }
    }
  }
  drawLighting(x, camX, camY) {
    const L = this.level, p = this.game.player;
    const pv = this.viewOf(p);
    // Spielerlicht (Stirnlampe): Maske an Spielerkachel
    const key = `${p.x},${p.y},${L.id}`;
    if (key !== this.playerLightKey) { this.playerLightKey = key; this.playerLight = this.lighting.makeSprite(L, p.x, p.y, 9, '#fff0dc', true); this.playerLightB = this.lighting.makeSprite(L, p.x, p.y, 4, '#ffe0b0', true); }
    const extras = [];
    const pc = { px: pv.px + TILE / 2, py: pv.py + TILE / 2 };
    // Spielerlicht wird relativ zur Kachel gezeichnet, folgt aber animiert
    const dx = pv.px - p.x * TILE, dy = pv.py - p.y * TILE;
    extras.push({ sprite: this.playerLight, px: (p.x + 0.5) * TILE + dx, py: (p.y + 0.5) * TILE + dy, intensity: 0.66 });
    extras.push({ sprite: this.playerLightB, px: (p.x + 0.5) * TILE + dx, py: (p.y + 0.5) * TILE + dy, intensity: 0.36 });
    for (const f of this.flashLights) extras.push({ sprite: f.sprite, px: f.px, py: f.py, intensity: f.intensity * (1 - f.t / f.life) });
    for (const pr of this.projectiles) { const k = Math.min(1, pr.t / pr.dur); if (pr.kind === 'zap' || pr.kind === 'plasma' || pr.kind === 'bullet') extras.push({ sprite: this.genericLight(pr.kind === 'plasma' ? '#ff5a3a' : pr.kind === 'zap' ? '#3fe0ff' : '#ffd070', 3), px: pr.fx + (pr.tx - pr.fx) * k, py: pr.fy + (pr.ty - pr.fy) * k, intensity: 0.7 }); }
    // Lichter von Feinden mit leuchtenden Augen (schwach)
    for (const a of L.actors) if (a.kind === 'enemy' && a.alive && L.visible[a.y * L.w + a.x]) { const v = this.viewOf(a); extras.push({ sprite: this.genericLight(a.robot ? '#ff3a2a' : '#6a7a5a', 2), px: v.px + 16, py: v.py + 14, intensity: a.robot ? 0.25 : 0.08 }); }
    const lc = this.lighting.render({ camX, camY, w: this.vw, h: this.vh, ambient: this.amb.color, time: this.time, level: L, player: p, flash: Math.max(this.lightning, this.flash || 0), extraLights: extras });
    x.globalCompositeOperation = 'multiply';
    x.drawImage(lc, 0, 0);
    x.globalCompositeOperation = 'source-over';
    // Bloom: Lichtfarbe leicht additiv zurück
    x.globalCompositeOperation = 'lighter'; x.globalAlpha = 0.1; x.drawImage(lc, 0, 0); x.globalAlpha = 1; x.globalCompositeOperation = 'source-over';
  }
  drawGlow(x, L, camX, camY, inView, vis, expl) {
    x.globalCompositeOperation = 'lighter';
    for (const pr of L.props) {
      if (pr.dead || !inView(pr.x, pr.y) || !expl(pr.x, pr.y)) continue;
      const art = this.props.get(pr.type, pr.id);
      const f = art.fps ? Math.floor(this.time * art.fps + pr.id) % art.frames.length : 0;
      let g = art.glow[f]; if (pr.type === 'truhe' && pr.opened) g = this.props.get('truhe_open', 0).glow[0];
      const px = pr.x * TILE + 16 - art.w / 2, py = pr.y * TILE + 32 - art.h + (art.ground ? -4 : 0);
      x.globalAlpha = (vis(pr.x, pr.y) ? 0.85 : 0.3) * (pr.type === 'terminal' ? 0.8 + 0.2 * Math.sin(this.time * 7 + pr.id) : 1);
      x.drawImage(g, Math.round(px - camX), Math.round(py - camY));
    }
    for (const a of L.actors) {
      if (!a.alive) continue;
      const v = this.views.get(a); if (!v || !v.drawn) continue;
      if (a.kind === 'enemy' && !L.visible[a.y * L.w + a.x]) continue;
      const fr = this.frames(a); let name = v.lunge ? 'attack' : 'idle0';
      const gl = fr.frames[name].glow;
      const { sx, sy, dw } = v.drawn;
      x.globalAlpha = a.hasStatus && a.hasStatus('betaeubt') ? 0.25 : 1;
      x.save(); if (a.facing < 0) { x.translate(sx + dw, sy); x.scale(-1, 1); x.drawImage(gl, 0, 0); } else x.drawImage(gl, sx, sy); x.restore();
    }
    for (const r of this.rings) {
      const k = r.t / r.dur; if (k < 0 || k > 1) continue;
      x.globalAlpha = (1 - k) * (r.thin ? 0.5 : 0.9); x.strokeStyle = r.color; x.lineWidth = r.thin ? 1 : 2;
      x.beginPath(); x.ellipse(r.x - camX, r.y - camY, r.r * k, r.r * k * (r.thin ? 0.5 : 0.8), 0, 0, 7); x.stroke();
    }
    x.globalAlpha = 1; x.globalCompositeOperation = 'source-over';
    // additive Partikel erneut mit Leuchten
    for (const p of this.particles.list) {
      if (!p.glow || p.delay > 0) continue;
      const t = p.life / p.max; x.globalCompositeOperation = 'lighter'; x.globalAlpha = Math.min(1, t) * 0.7; x.fillStyle = p.color; x.fillRect(Math.round(p.x - camX - 1), Math.round(p.y - camY - 1), 3, 3);
    }
    x.globalAlpha = 1; x.globalCompositeOperation = 'source-over';
  }
  drawWeather(x, camX, camY) {
    if (!this.amb.rain) return;
    x.globalCompositeOperation = 'lighter';
    x.strokeStyle = 'rgba(150,180,230,0.28)'; x.lineWidth = 1; x.beginPath();
    const dt = 1 / 60, wind = 0.28;
    for (const r of this.rain) {
      r.y += (220 + r.s * 160) * dt; r.x += (220 + r.s * 160) * dt * wind;
      if (r.y > this.vh + 8) { r.y = -8; r.x = Math.random() * this.vw; }
      if (r.x > this.vw + 8) r.x = -8;
      x.moveTo(Math.round(r.x), Math.round(r.y)); x.lineTo(Math.round(r.x - 2 * wind * r.s * 4), Math.round(r.y - 5 * r.s));
    }
    x.stroke(); x.globalCompositeOperation = 'source-over';
  }
  drawWorldUI(x, L, camX, camY, vis) {
    x.font = `8px ${FONT}`; x.textBaseline = 'alphabetic'; x.textAlign = 'center';
    const outline = (txt, px, py, col, big) => { x.fillStyle = '#05060a'; for (const [dx, dy] of [[-1, 0], [1, 0], [0, -1], [0, 1], [1, 1]]) x.fillText(txt, px + dx, py + dy); x.fillStyle = col; x.fillText(txt, px, py); };
    // Lebensbalken, Status, Hinweise
    for (const a of L.actors) {
      if (a.kind !== 'enemy' || !a.alive || !vis(a.x, a.y)) continue;
      const v = this.views.get(a); if (!v) continue;
      const cx = v.px + 16 - camX, top = (v.drawn ? v.drawn.sy : v.py - camY) - 2;
      const frac = a.hp / a.maxHp, w = a.big ? 26 : 18, bx = Math.round(cx - w / 2), by = Math.round(top - 3);
      if (frac < 1 || a.big || this.overlays.hoverActor === a) {
        x.fillStyle = '#05060a'; x.fillRect(bx - 1, by - 1, w + 2, 4);
        x.fillStyle = '#4a1418'; x.fillRect(bx, by, w, 2);
        x.fillStyle = frac > 0.5 ? '#d83a32' : frac > 0.25 ? '#e0701a' : '#ffb02a'; x.fillRect(bx, by, Math.max(1, Math.round(w * frac)), 2);
        x.fillStyle = 'rgba(255,255,255,0.35)'; x.fillRect(bx, by, Math.max(1, Math.round(w * frac)), 1);
      }
      // Statussymbole
      let ix = Math.round(cx - (a.statuses.length * 9) / 2);
      for (const s of a.statuses) { x.drawImage(iconCanvas(STATUS[s.id]?.icon || 'weak', 'skill'), ix, by - 10, 8, 8); ix += 9; }
      if (v.alert > 0) { outline('!', cx, by - 8 - (1 - v.alert) * 3, '#ffd24a'); }
      if (a.state === 'sleep') outline('z', cx + 6, by - 4 - Math.sin(this.time * 2) * 2, '#a8c8ff');
      if (a.pending) outline('!', cx, by - 8, '#ff4a3a');
    }
    // Zahlen
    for (const f of this.floats) {
      if (f.t < 0) continue;
      const k = f.t / f.life;
      const px = (f.tx + 0.5) * TILE - camX, py = (f.ty) * TILE - camY - 6 - f.off - k * 18 - Math.sin(Math.min(1, k * 3) * Math.PI) * 4;
      x.globalAlpha = k > 0.7 ? 1 - (k - 0.7) / 0.3 : 1;
      x.font = `${f.big ? 11 : 9}px ${FONT}`;
      outline(f.text, Math.round(px), Math.round(py), f.color);
    }
    x.globalAlpha = 1;
    // Sprechblasen
    x.font = `7px ${FONT}`;
    for (const b of this.barks) {
      const v = this.views.get(b.actor); if (!v || !vis(b.actor.x, b.actor.y)) continue;
      const lines = this.wrap(x, b.text, 92);
      const w = Math.max(...lines.map((l) => x.measureText(l).width)) + 8, h = lines.length * 8 + 6;
      const cx = Math.round(v.px + 16 - camX), by = Math.round((v.drawn ? v.drawn.sy : v.py - camY) - 18 - h);
      const a = b.t < 0.15 ? b.t / 0.15 : b.t > b.life - 0.4 ? (b.life - b.t) / 0.4 : 1;
      x.globalAlpha = a;
      x.fillStyle = '#05060a'; x.fillRect(cx - w / 2 - 1, by - 1, w + 2, h + 2);
      x.fillStyle = b.actor.robot ? '#16222a' : '#2a2620'; x.fillRect(cx - w / 2, by, w, h);
      x.fillStyle = b.actor.robot ? '#3fe0ff' : '#e8d8b0'; x.fillRect(cx - w / 2, by, w, 1);
      x.fillStyle = '#05060a'; x.fillRect(cx - 1, by + h, 3, 2); x.fillStyle = b.actor.robot ? '#16222a' : '#2a2620'; x.fillRect(cx - 1, by + h, 3, 1);
      x.fillStyle = b.actor.robot ? '#bff6ff' : '#fff0d0';
      lines.forEach((l, i) => x.fillText(l, cx, by + 8 + i * 8));
    }
    x.globalAlpha = 1;
    // NPC-Namen (leise) wenn in Nähe
    const p = this.game.player;
    for (const a of L.actors) {
      if (a.kind !== 'npc') continue;
      const v = this.views.get(a); if (!v || !v.drawn || dist(a, p) > 5) continue;
      x.font = `7px ${FONT}`; outline(a.name, Math.round(v.px + 16 - camX), Math.round(v.drawn.sy - 4), a.color || '#fff');
      if (this.game.quests && dist(a, p) <= 6) { /* Platz für Quest-Marker */ }
    }
    // Gebäudeschilder
    if (L.biome === 'lager') this.drawSigns(x, camX, camY);
  }
  drawSigns(x, camX, camY) {
    const signs = [['Zur Letzten Batterie', 12, 8, '#ffb86a'], ['Kommandantur', 26, 6, '#ffe0a0'], ['Werkstatt Lötzinn', 41, 8, '#7fe8ff'], ['Sanitäter Kleber', 11, 27, '#ff7a7a'], ['Schrott-Schorsch', 34, 24, '#e8c070']];
    x.font = `7px ${FONT}`; x.textAlign = 'center';
    for (const [t, tx, ty, col] of signs) {
      if (!this.level.explored[ty * this.level.w + tx]) continue;
      const px = Math.round(tx * TILE + 16 - camX), py = Math.round(ty * TILE + 12 - camY);
      const fl = 0.8 + 0.2 * Math.sin(this.time * 3 + tx);
      x.globalAlpha = fl; x.fillStyle = '#05060a'; for (const [dx, dy] of [[-1, 0], [1, 0], [0, 1], [0, -1]]) x.fillText(t, px + dx, py + dy);
      x.fillStyle = col; x.fillText(t, px, py); x.globalAlpha = 1;
    }
  }
  wrap(x, text, maxW) {
    const words = text.split(' '), lines = []; let cur = '';
    for (const w of words) { const t = cur ? cur + ' ' + w : w; if (x.measureText(t).width > maxW && cur) { lines.push(cur); cur = w; } else cur = t; }
    if (cur) lines.push(cur);
    return lines;
  }
  drawPost(x) {
    const w = this.vw, h = this.vh;
    const g = x.createRadialGradient(w / 2, h / 2, Math.min(w, h) * 0.35, w / 2, h / 2, Math.max(w, h) * 0.72);
    g.addColorStop(0, 'rgba(2,4,10,0)'); g.addColorStop(1, 'rgba(2,4,10,0.62)');
    x.fillStyle = g; x.fillRect(0, 0, w, h);
    if (this.hurtFlash > 0) { const hg = x.createRadialGradient(w / 2, h / 2, Math.min(w, h) * 0.25, w / 2, h / 2, Math.max(w, h) * 0.7); hg.addColorStop(0, 'rgba(200,20,20,0)'); hg.addColorStop(1, `rgba(220,20,20,${0.55 * this.hurtFlash})`); x.fillStyle = hg; x.fillRect(0, 0, w, h); }
    // Low-HP-Puls
    const p = this.game.player;
    if (p && p.alive && p.hp / p.maxHp < 0.3) { const k = 0.12 + 0.08 * Math.sin(this.time * 5); const hg = x.createRadialGradient(w / 2, h / 2, Math.min(w, h) * 0.3, w / 2, h / 2, Math.max(w, h) * 0.7); hg.addColorStop(0, 'rgba(160,0,0,0)'); hg.addColorStop(1, `rgba(180,10,10,${k * 2})`); x.fillStyle = hg; x.fillRect(0, 0, w, h); }
  }

  // ---------------------------------------------------------------- Hilfen für die UI
  screenToTile(clientX, clientY) {
    const r = this.cv.getBoundingClientRect();
    const cx = (clientX - r.left) / this.scale, cy = (clientY - r.top) / this.scale;
    const c = this.camPx || this.cam;
    return { x: Math.floor((cx + c.x) / TILE), y: Math.floor((cy + c.y) / TILE) };
  }
  tileToScreen(tx, ty) {
    const c = this.camPx || this.cam;
    return { x: ((tx + 0.5) * TILE - c.x) * this.scale, y: ((ty + 0.5) * TILE - c.y) * this.scale };
  }
}
