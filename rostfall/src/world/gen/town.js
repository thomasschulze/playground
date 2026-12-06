import { T } from '../../data/tiles.js';
import { Level } from '../level.js';
import { fbm } from '../../core/noise.js';

const W = 54, H = 38;

/** Handgesetzter Lagerplan: das Flüchtlingslager „Notstrom" in den Resten eines Einkaufszentrums. */
export function generateTown(seed = 7) {
  const L = new Level({ id: 'lager', name: 'Lager Notstrom', biome: 'lager', w: W, h: H, depth: 0, seed });
  const set = (x, y, t) => L.setTile(x, y, t);
  const rect = (x, y, w, h, t) => { for (let j = y; j < y + h; j++) for (let i = x; i < x + w; i++) set(i, j, t); };

  // Boden: Asphalt, überwuchert an den Rändern, Pflaster im Zentrum
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const n = fbm(x, y, 7, seed);
    set(x, y, n > 0.62 ? T.GRAS : n < 0.28 ? T.ERDE : T.ASPHALT);
  }
  rect(18, 14, 18, 9, T.PFLASTER);
  rect(24, 22, 6, 12, T.PFLASTER);
  rect(24, 2, 6, 12, T.PFLASTER);
  rect(35, 16, 17, 4, T.PFLASTER);
  rect(2, 16, 17, 4, T.PFLASTER);

  // Ruinen-Außenmauer mit Lücken (unregelmäßig)
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const edge = Math.min(x, y, W - 1 - x, H - 1 - y);
    const thick = 2 + (fbm(x, y, 3, seed + 5) > 0.55 ? 1 : 0);
    if (edge < thick) set(x, y, fbm(x, y, 4, seed + 9) > 0.5 ? T.ZIEGELWAND : T.SCHUTTWAND);
  }

  // Container-Gebäude (Dach 2 Reihen + Frontreihe)
  const building = (x, y, w, door, kind = T.CONTAINER) => {
    rect(x, y, w, 2, T.WELLBLECH);
    rect(x, y + 2, w, 1, kind);
    set(x + door, y + 2, T.LADENTUER);
    return { x, y, w, doorX: x + door, doorY: y + 3 };
  };
  const inn = building(6, 6, 12, 5);
  const brandt = building(21, 4, 10, 5);
  const werk = building(36, 6, 11, 5);
  const medic = building(6, 25, 10, 4);
  const lager = building(38, 26, 9, 4);

  L.zones.push({ x: 0, y: 0, w: W, h: H, name: 'Lager Notstrom' });
  L.spawn = { x: 27, y: 26 };

  // Ausgänge
  const gate = (x, y, to, label) => { set(x, y, T.AUSGANG); L.stairs[`${x},${y}`] = { to, label }; };
  for (const [x, y] of [[26, 0], [27, 0], [26, 1], [27, 1], [25, 0], [25, 1]]) set(x, y, T.PFLASTER);
  gate(26, 0, 'ruinen:0', 'Nordtor: Die Ruinen');
  for (const [x, y] of [[W - 1, 17], [W - 1, 18], [W - 2, 17], [W - 2, 18], [W - 3, 17], [W - 3, 18], [W - 3, 16]]) set(x, y, T.PFLASTER);
  gate(W - 1, 17, 'fabrik:0', 'Osttor: Fabrik 7');
  for (const [x, y] of [[0, 17], [0, 18], [1, 17], [1, 18], [2, 17], [2, 18]]) set(x, y, T.PFLASTER);
  gate(0, 18, 'kern:0', 'Westtor: Der Kern (versiegelt)');
  L.stairs['0,18'].requires = 'kernschluessel';
  L.stairs[`${W - 1},17`].recommend = 5;

  // Props – Lagerleben
  L.addProp('lagerfeuer', 27, 18);
  for (const [x, y] of [[25, 20], [29, 20], [24, 17], [30, 17]]) L.addProp('bank', x, y);
  L.addProp('brunnen', 21, 19);
  for (const [x, y] of [[4, 16], [4, 20], [49, 15], [49, 20], [24, 10], [30, 10], [27, 32], [16, 12], [36, 24]]) L.addProp('tonnenfeuer', x, y);
  for (const [x, y] of [[19, 14], [35, 14], [19, 22], [35, 22], [26, 4], [27, 4]].slice(0, 4)) L.addProp('laterne', x, y);
  for (const [x, y] of [[26, 12], [28, 24], [26, 30], [10, 14], [44, 14], [9, 30], [44, 32]]) L.addProp('laterne', x, y);
  for (const [x, y] of [[8, 20], [14, 31], [43, 22], [46, 33], [12, 34]]) L.addProp('wrack', x, y);
  for (const [x, y] of [[18, 30], [33, 31], [10, 17], [46, 24], [47, 14]]) L.addProp('fass', x, y);
  for (const [x, y] of [[32, 32], [20, 33], [13, 22], [41, 33]]) L.addProp('kiste', x, y);
  for (let x = 20; x < 24; x++) L.addProp('sandsack', x, 10);
  for (let x = 29; x < 33; x++) L.addProp('sandsack', x, 10);
  L.addProp('sandsack', 25, 9); L.addProp('sandsack', 31, 9);
  L.addProp('antenne', 47, 12);
  L.addProp('schild', 24, 3, { text: 'NORD: Die Ruinen (Stufe 1+) – „Überwucherte Erinnerungen. Mit Maschinengewehr."' });
  L.addProp('schild', W - 5, 15, { text: 'OST: Fabrik 7 (Stufe 5+) – „Hier wird gearbeitet. Gegen Sie."' });
  L.addProp('schild', 5, 15, { text: 'WEST: Der Kern (Stufe 8+) – Versiegelt. Admin-Schlüsselkarte nötig. „Bitte klingeln. Oder sprengen."' });
  L.addProp('stand', 33, 25); L.addProp('stand', 35, 25);
  L.addProp('tisch', 10, 12); L.addProp('stuhl', 9, 12); L.addProp('stuhl', 11, 12);
  L.addProp('tisch', 14, 12); L.addProp('stuhl', 13, 12); L.addProp('stuhl', 15, 12);
  L.addProp('zaun', 5, 27); L.addProp('zaun', 5, 28);
  for (let x = 17; x < 21; x++) L.addProp('zaun', x, 26);
  L.addProp('schrein', 17, 29);
  for (const [x, y] of [[12, 16], [38, 22], [22, 33], [40, 12], [8, 33]]) L.addProp('busch', x, y);
  for (const [x, y] of [[3, 5], [50, 4], [4, 33], [50, 34], [14, 4]]) L.addProp('baum', x, y);
  L.addProp('graffiti', 22, 9, { text: 'MAMA WATCHES' }); L.addProp('kabel', 31, 21); L.addProp('kabel', 14, 20);

  // Lichter
  for (const p of L.props) {
    if (p.type === 'lagerfeuer') L.addLight(p.x, p.y, 8, '#ff9a4a', 1.25, 0.18);
    else if (p.type === 'tonnenfeuer') L.addLight(p.x, p.y, 6, '#ff8a3a', 1, 0.2);
    else if (p.type === 'laterne') L.addLight(p.x, p.y, 7, '#ffe2a0', 0.95, 0.06);
    else if (p.type === 'schrein') L.addLight(p.x, p.y, 4, '#4fe0d0', 0.9, 0.05);
  }
  L.addLight(inn.doorX, inn.doorY, 6, '#ffb86a', 1, 0.1);
  L.addLight(werk.x + 5, werk.doorY, 6, '#7fe8ff', 0.9, 0.12);
  L.addLight(medic.x + 4, medic.doorY, 5, '#ff7a7a', 0.8, 0.05);
  L.addLight(brandt.x + 5, brandt.doorY, 6, '#ffe0a0', 0.9, 0.05);

  L.meta = {
    npcs: [
      { id: 'heinz', x: inn.doorX, y: inn.doorY + 1 },
      { id: 'brandt', x: brandt.doorX, y: brandt.doorY + 1 },
      { id: 'loetzinn', x: werk.doorX, y: werk.doorY + 1 },
      { id: 'doc', x: medic.doorX, y: medic.doorY + 1 },
      { id: 'schorsch', x: 34, y: 26 },
      { id: 'toastbot', x: 29, y: 19 },
    ],
    ambient: 'lager',
  };
  return L;
}
