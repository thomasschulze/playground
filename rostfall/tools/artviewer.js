import { TileAtlas, wallKind } from '../src/render/art/tiles.js';
import { T } from '../src/data/tiles.js';
const atlas = new TileAtlas();
const cv = document.getElementById('c');
const S = 32, Z = 2;
const floors = [T.ASPHALT, T.BETON, T.GRAS, T.ERDE, T.PFLASTER, T.GITTERROST, T.TECHBODEN, T.FLIESEN, T.TREPPE_AB, T.TREPPE_AUF, T.AUSGANG];
const walls = [T.ZIEGELWAND, T.SCHUTTWAND, T.METALLWAND, T.SERVERWAND, T.CONTAINER, T.LADENTUER, T.WELLBLECH];
cv.width = 6 * S * Z + 10; cv.height = (floors.length + walls.length * 2) * S * Z + 40;
const x = cv.getContext('2d'); x.imageSmoothingEnabled = false; x.fillStyle = '#222'; x.fillRect(0, 0, cv.width, cv.height);
let y = 0;
for (const f of floors) { for (let v = 0; v < 6; v++) x.drawImage(atlas.floorCanvas(f, v), v * S * Z, y, S * Z, S * Z); y += S * Z; }
for (const w of walls) { for (let v = 0; v < 6; v++) x.drawImage(atlas.frontCanvas(w, v), v * S * Z, y, S * Z, S * Z); y += S * Z; for (let v = 0; v < 4; v++) x.drawImage(atlas.topCanvas(w, v), v * S * Z, y, S * Z, S * Z); y += S * Z; }
window.__done = true;
import { buildActorFrames, heroSpec } from '../src/render/art/actors.js';
import { CLASSES } from '../src/data/classes.js';
const cv2 = document.getElementById('d');
const keys = ['rat', 'dog', 'bulldozer', 'raider', 'raider_gun', 'spider', 'drone', 'endo', 'endo_gun', 'zombie', 'preacher', 'hunter', 'boss_abriss', 'boss_werk', 'boss_mama', 'toaster', 'commander', 'engineer', 'medic', 'trader', 'barkeep'];
const Z2 = 3;
cv2.width = 5 * 64 * Z2; cv2.height = (keys.length + 3) * 64 * Z2;
const x2 = cv2.getContext('2d'); x2.imageSmoothingEnabled = false; x2.fillStyle = '#2a2d38'; x2.fillRect(0, 0, cv2.width, cv2.height);
let row = 0;
const names = ['idle0', 'idle1', 'walk0', 'walk1', 'attack'];
for (const k of keys) { const f = buildActorFrames(k); names.forEach((n, i) => { x2.drawImage(f.frames[n].c, i * 64 * Z2, row * 64 * Z2, f.w * Z2, f.h * Z2); }); row++; }
for (const cls of Object.keys(CLASSES)) { const c = CLASSES[cls]; const eq = { weapon: { icon: { brecher: 'crowbar', spaeher: 'pistol', hacker: 'terminal' }[cls] }, body: { icon: 'jacket' }, offhand: cls === 'brecher' ? { icon: 'shield' } : cls === 'hacker' ? { icon: 'capacitor' } : null, head: cls === 'spaeher' ? { icon: 'cap' } : null, feet: { icon: 'boots' } }; const f = buildActorFrames('hero', heroSpec(c.look, eq)); names.forEach((n, i) => { x2.drawImage(f.frames[n].c, i * 64 * Z2, row * 64 * Z2, f.w * Z2, f.h * Z2); }); row++; }
