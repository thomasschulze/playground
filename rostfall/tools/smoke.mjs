import { Game } from '../src/game/game.js';
import { DUNGEONS } from '../src/data/dungeons.js';
import { serializeGame, loadGame, encodeSave, decodeSave } from '../src/game/saveload.js';
import { skillsFor } from './util.mjs';

const g = new Game();
const errs = [];
g.bus.on('*', () => {});
for (const cls of ['brecher', 'spaeher', 'hacker']) {
  g.newGame({ classId: cls, name: 'Test', difficulty: 'normal', seed: 1234 });
  console.log(cls, 'HP', g.player.maxHp, 'dmg', g.player.dmg, 'acc', g.player.acc, 'lvl', g.level.name, g.level.w + 'x' + g.level.h);
  g.player.level = 12; g.player.hp = g.player.maxHp = 400; g.player.hp = 400;
  for (const d of Object.keys(DUNGEONS)) {
    for (let f = 0; f < DUNGEONS[d].floors; f++) {
      const L = g.getLevel(`${d}:${f}`);
      const enemies = L.actors.filter((a) => a.kind === 'enemy').length;
      const props = L.props.length;
      // Erreichbarkeit der Treppen
      console.log(' ', L.id, L.w + 'x' + L.h, 'enemies', enemies, 'props', props, 'lights', L.lights.length, 'stairs', Object.keys(L.stairs).join('|'), 'spawn', JSON.stringify(L.spawn));
    }
  }
  // Zufallslauf
  g.enterLevel('ruinen:0', 'stairs', 'lager');
  let t = 0;
  for (let i = 0; i < 1500 && g.mode === 'play'; i++) {
    const r = Math.random();
    const p = g.player;
    if (r < 0.1) g.exploreStep();
    else if (r < 0.5) { const e = g.level.actors.filter((a) => a.kind === 'enemy' && a.alive).sort((a, b) => Math.hypot(a.x - p.x, a.y - p.y) - Math.hypot(b.x - p.x, b.y - p.y))[0]; if (e) { if (!g.attack(e)) g.startTravel(e.x, e.y); } else g.exploreStep(); }
    else if (r < 0.7) { const ids = skillsFor(g); const id = ids[Math.floor(Math.random() * ids.length)]; if (id) g.useSkill(id, null); }
    else g.step(Math.floor(Math.random() * 3) - 1, Math.floor(Math.random() * 3) - 1);
    if (p.hp < 100) p.hp = p.maxHp;
    t++;
  }
  console.log(' turns', g.turn, 'kills', g.stats.kills, 'lvl', g.player.level, 'inv', g.player.inventory.length, 'gold', g.player.gold);
  const s = serializeGame(g);
  const enc = encodeSave(s);
  console.log(' save bytes', enc.length);
  const g2 = new Game();
  loadGame(g2, decodeSave(enc));
  console.log(' loaded', g2.level.id, g2.player.name, g2.player.hp);
}
console.log('OK');
