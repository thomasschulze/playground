import { Game } from '../src/game/game.js';
import { makeItem } from '../src/game/loot.js';
const g = new Game(); g.newGame({ classId: 'brecher', seed: 5 });
g.quests.accept('erstkontakt');
g.quests.state.erstkontakt.progress[0] = 4; g.quests.refresh();
console.log('status', g.quests.status('erstkontakt'));
while (g.player.inventory.length < 32) g.player.inventory.push(makeItem('schrott', { rng: g.rng, qty: 1 }) && { ...makeItem('schrott', { rng: g.rng }), uid: 'x' + g.player.inventory.length, base: 'x' + g.player.inventory.length });
console.log('turnin', g.quests.turnIn('erstkontakt'), 'ground items', g.level.itemsAt(g.player.x, g.player.y).length, g.quests.status('erstkontakt'), g.quests.progressOf('erstkontakt'));
