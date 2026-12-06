import { T, PROP_DEFS } from '../../data/tiles.js';
import { SPAWN_POOLS } from '../../data/enemies.js';
import { makeEnemy } from '../entities.js';
import { DIRS8, dist } from '../../core/constants.js';
import { bfs } from '../../core/grid.js';
import { fbm } from '../../core/noise.js';

/** Setzt Treppen, Props, Lichter und Gegner. Arbeitet auf bereits gegrabenem Gelände. */
export function populate(L, res, { spec, dk, floor, last, game, rng }) {
  const { w, h } = L;
  const walk = (x, y) => L.defAt(x, y).walk;
  const cells = res.cells || collectCells(L);
  const biome = spec.ambient;

  // ---- Start / Ziel
  let start, goal;
  if (res.rooms) { start = { x: res.start.cx, y: res.start.cy }; goal = { x: res.far.cx, y: res.far.cy }; }
  else {
    const open = new Set(cells.map((c) => c.y * w + c.x));
    const a = cells[Math.floor(rng.next() * cells.length)];
    const d0 = bfs(L, a.x, a.y, walk);
    let far1 = a, m = 0; for (const c of cells) { const d = d0[c.y * w + c.x]; if (d > m) { m = d; far1 = c; } }
    const d1 = bfs(L, far1.x, far1.y, walk);
    let far2 = far1; m = 0; for (const c of cells) { const d = d1[c.y * w + c.x]; if (d > m) { m = d; far2 = c; } }
    start = far1; goal = far2;
  }
  // Treppe auf (zurück)
  const placeStair = (pos, type, to, label) => {
    const spot = nearestFloor(L, pos.x, pos.y, (x, y) => walk(x, y) && !L.stairs[`${x},${y}`]);
    L.setTile(spot.x, spot.y, type);
    L.stairs[`${spot.x},${spot.y}`] = { to, label };
    return spot;
  };
  const upTo = floor === 0 ? 'lager' : `${dk}:${floor - 1}`;
  const up = placeStair(start, T.TREPPE_AUF, upTo, floor === 0 ? 'Zurück ins Lager' : 'Treppe aufwärts');
  L.spawn = { x: up.x + (walk(up.x + 1, up.y) ? 1 : walk(up.x - 1, up.y) ? -1 : 0), y: up.y + (walk(up.x + 1, up.y) || walk(up.x - 1, up.y) ? 0 : 1) };
  if (!last) placeStair(goal, T.TREPPE_AB, `${dk}:${floor + 1}`, 'Treppe abwärts');
  const bossDead = game.bossKilled[spec.boss];

  // ---- Wandvarianten & Tiefe
  decorateWalls(L, biome);

  // ---- Props
  const freeCells = cells.filter((c) => walk(c.x, c.y) && dist(c, up) > 3 && !L.stairs[`${c.x},${c.y}`]);
  rng.shuffle(freeCells);
  const taken = new Set();
  const take = (type, n, cond = () => true, data = {}) => {
    let k = 0;
    for (const c of freeCells) {
      if (k >= n) break;
      const key = c.y * w + c.x;
      if (taken.has(key) || !walk(c.x, c.y) || L.stairs[`${c.x},${c.y}`] || !cond(c)) continue;
      if (PROP_DEFS[type].blocks && !safeToBlock(L, c.x, c.y)) continue;
      taken.add(key);
      L.addProp(type, c.x, c.y, typeof data === 'function' ? data(c) : { ...data });
      k++;
    }
  };
  const area = freeCells.length;
  const near = (c, types) => DIRS8.some(([dx, dy]) => L.propAt(c.x + dx, c.y + dy)); // eslint-disable-line
  const nextToWall = (c) => [[0, -1], [-1, 0], [1, 0], [0, 1]].some(([dx, dy]) => L.isWall(c.x + dx, c.y + dy));
  if (biome === 'ruinen') {
    take('wrack', area / 55); take('fels', area / 40); take('baum', area / 45, (c) => L.tileAt(c.x, c.y) === T.GRAS);
    take('busch', area / 22, (c) => L.tileAt(c.x, c.y) === T.GRAS || rng.chance(0.2)); take('fass', area / 90, nextToWall); take('kiste', area / 110, nextToWall);
    take('knochen', area / 90); take('schrott', area / 50); take('trummer', area / 40); take('pfuetze', area / 60); take('kabel', area / 90);
    take('laterne', area / 120); take('tonnenfeuer', Math.max(1, Math.floor(area / 380)), nextToWall);
    take('graffiti', area / 140, nextToWall, () => ({ text: rng.pick(['„MAMA SIEHT DICH"', '„Update verweigert!"', '„Hier war Karl. Karl ist weg."', '„Roboter sind auch nur Toaster mit Ehrgeiz"']) }));
  } else if (biome === 'fabrik') {
    take('fass', area / 55, nextToWall); take('kiste', area / 50, nextToWall); take('rohr', area / 80, nextToWall); take('foerderband', area / 85);
    take('konsole', area / 90, nextToWall); take('kabel', area / 45); take('schrott', area / 70); take('pfuetze', area / 90); take('knochen', area / 160);
    take('schild', area / 150, nextToWall, () => ({ text: rng.pick(['„Sicherheit geht vor. Ihre nicht."', '„Seit 0 Tagen ohne Arbeitsunfall (Mensch)."', '„Bitte Helm tragen. Wir bedauern den Kopf."']) }));
  } else {
    take('servertuerm', area / 38, nextToWall); take('konsole', area / 55, nextToWall); take('kabel', area / 22); take('terminal', area / 110, nextToWall);
    take('kern', 0); take('schild', area / 200, nextToWall, () => ({ text: rng.pick(['„Betreten für Menschen verboten. Auch für alle anderen."', '„Mama weiß alles."']) }));
  }
  take('truhe', Math.max(2, Math.round(area / 150)), (c) => true);
  take('schrein', 1, (c) => dist(c, up) > 8);
  // Terminals mit Lore im Kern
  // ---- Lichter
  for (const p of L.props) {
    const col = { tonnenfeuer: ['#ff8a3a', 6, 1, 0.22], laterne: ['#ffd9a0', 7, 0.9, 0.08], schrein: ['#4fe0d0', 4, 0.9, 0.05], terminal: ['#6fe8ff', 4, 0.8, 0.1], konsole: ['#5cf0c0', 3.5, 0.55, 0.15], servertuerm: ['#4fa8ff', 3.5, 0.55, 0.12], truhe: ['#ffd24a', 2.5, 0.35, 0.05] }[p.type];
    if (col) L.addLight(p.x, p.y, col[1], col[0], col[2], col[3]);
  }
  for (const [key, st] of Object.entries(L.stairs)) { const [x, y] = key.split(',').map(Number); L.addLight(x, y, 5, st.to === 'lager' || key === `${up.x},${up.y}` ? '#8fd0ff' : '#ffb060', 0.9, 0.05); }
  // zusätzliche Wandlampen / Neonlicht
  const wallLamps = Math.round(area / (biome === 'ruinen' ? 180 : 90));
  const lampColor = biome === 'kern' ? ['#ff3a4a', '#4fa8ff', '#7fffe0'] : biome === 'fabrik' ? ['#ffb04a', '#ff5a3a', '#ffe9a0'] : ['#ff5a4a', '#7fe0ff', '#ffd08a'];
  let lamps = 0;
  for (const c of rng.shuffle([...freeCells])) {
    if (lamps >= wallLamps) break;
    if (!nextToWall(c)) continue;
    L.addLight(c.x, c.y, rng.int(4, 7), rng.pick(lampColor), 0.85, rng.float(0.05, 0.25), { wall: true });
    lamps++;
  }

  // ---- Gegner
  const pool = (SPAWN_POOLS[biome] || SPAWN_POOLS.ruinen).filter((e) => floor >= e[2] && floor <= e[3] + 3).map((e) => [e[0], e[1]]);
  const groups = Math.round(area / 85 * (1 + floor * 0.12));
  const safeR = 9;
  let placedGroups = 0;
  const spots = rng.shuffle([...freeCells]).filter((c) => dist(c, L.spawn) > safeR);
  for (const c of spots) {
    if (placedGroups >= groups) break;
    if (!L.isFree(c.x, c.y) || taken.has(c.y * w + c.x)) continue;
    const kind = rng.weighted(pool);
    const size = ['wachhund', 'schrottratte', 'drohne'].includes(kind) ? rng.int(2, 4) : kind === 'abrissbot' ? 1 : rng.int(1, 3);
    let placed = 0;
    for (let i = 0; i < size * 3 && placed < size; i++) {
      const x = c.x + rng.int(-2, 2), y = c.y + rng.int(-2, 2);
      if (!L.isFree(x, y) || dist({ x, y }, L.spawn) <= safeR || L.stairs[`${x},${y}`]) continue;
      const lvl = Math.max(1, L.areaLevel + (rng.chance(0.25) ? 1 : 0) - (rng.chance(0.2) ? 1 : 0));
      const e = makeEnemy(kind, lvl, x, y, rng);
      L.addActor(e); placed++;
    }
    if (placed) placedGroups++;
  }
  // Bossraum
  if (last) {
    const bc = res.far ? { x: res.far.cx, y: res.far.cy } : goal;
    const spot = nearestFloor(L, bc.x, bc.y, (x, y) => L.isFree(x, y));
    // Boss-Arena freiräumen
    for (const pr of L.props) if (dist(pr, spot) <= 4) pr.dead = true;
    L.props = L.props.filter((p) => !p.dead);
    L.lights = L.lights.filter((l) => dist(l, spot) > 4 || l.wall);
    L.actors = L.actors.filter((a) => dist(a, spot) > 5 || a.kind !== 'enemy');
    if (!bossDead) {
      const b = makeEnemy(spec.boss, L.areaLevel + 1, spot.x, spot.y, rng, { state: 'idle' });
      L.addActor(b);
    }
    L.addLight(spot.x, spot.y, 9, biome === 'kern' ? '#ff3a3a' : biome === 'fabrik' ? '#ff9a3a' : '#ff6a3a', 0.9, 0.1);
    L.meta = { ...(L.meta || {}), bossAt: spot };
  }
  L.meta = { ...(L.meta || {}), ambient: biome };
  delete L.meta?.rooms; // Raumliste wird nicht gespeichert
  if (res.rooms) L.meta.bossAt = L.meta.bossAt;
}

function collectCells(L) {
  const out = [];
  for (let y = 0; y < L.h; y++) for (let x = 0; x < L.w; x++) if (L.defAt(x, y).walk) out.push({ x, y });
  return out;
}
function nearestFloor(L, x, y, ok) {
  for (let r = 0; r < 20; r++) for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) {
    if (Math.max(Math.abs(dx), Math.abs(dy)) !== r) continue;
    if (L.inBounds(x + dx, y + dy) && ok(x + dx, y + dy)) return { x: x + dx, y: y + dy };
  }
  return { x, y };
}
function decorateWalls(L, biome) {
  for (let y = 0; y < L.h; y++) for (let x = 0; x < L.w; x++) {
    const t = L.tileAt(x, y);
    if (!L.defAt(x, y).wall) continue;
    const nf = [[0, 1], [0, -1], [1, 0], [-1, 0]].some(([dx, dy]) => L.defAt(x + dx, y + dy).walk);
    if (biome === 'fabrik' && nf && fbm(x, y, 6, L.seed + 3) > 0.55) L.setTile(x, y, T.ZIEGELWAND);
    if (biome === 'kern' && nf && fbm(x, y, 5, L.seed + 3) > 0.7) L.setTile(x, y, T.METALLWAND);
  }
}

const RING = [[0, -1], [1, -1], [1, 0], [1, 1], [0, 1], [-1, 1], [-1, 0], [-1, -1]];
/** Ein blockierendes Prop darf die Karte lokal nicht zerteilen: freie Nachbarn müssen einen zusammenhängenden Bogen bilden. */
function safeToBlock(L, x, y) {
  const free = RING.map(([dx, dy]) => L.isWalkable(x + dx, y + dy) || !!L.stairs[`${x + dx},${y + dy}`]);
  let arcs = 0;
  for (let i = 0; i < 8; i++) if (free[i] && !free[(i + 7) % 8]) arcs++;
  if (free.every(Boolean)) return true;
  return arcs <= 1 && free.filter(Boolean).length > 0;
}
