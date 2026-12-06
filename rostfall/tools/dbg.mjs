import { Game } from '../src/game/game.js';
const g = new Game();
g.newGame({ classId: 'brecher', name: 'Bot', seed: 42 });
g.enterLevel('ruinen:0', 'stairs', 'lager');
const p = g.player, L = g.level;
console.log('player', p.x, p.y, 'tile walk', L.isWalkable(p.x, p.y), 'visible count', L.visible.reduce((a,b)=>a+b,0), 'enemies', L.actors.filter(a=>a.kind==='enemy').length);
console.log(g.exploreStep(), g.turn, p.x, p.y);
console.log(g.step(1,0), g.step(-1,0), g.step(0,1), g.step(0,-1));
console.log(g.logs.slice(-5).map(l=>l.text));
console.log('---');
for (let i=0;i<5;i++){ const r=g.exploreStep(); console.log(i,r,g.turn,p.x,p.y,'hostiles',g.hostilesVisible(true).length, g.logs.at(-1).text); }
