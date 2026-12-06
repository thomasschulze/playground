#!/usr/bin/env node
/**
 * Headless simulation runner for debugging and balancing.
 * Usage: node tools/sim-run.mjs [missionId|all] [minutes=15] [difficulty=normal] [--human-ai] [--verbose]
 */
import { createWorld } from '../src/sim/index.js';
import { MISSIONS } from '../src/data/missions.js';

const args = process.argv.slice(2);
const which = args[0] || 'all';
const minutes = Number(args[1] || 15);
const difficulty = args[2] && !args[2].startsWith('--') ? args[2] : 'normal';
const humanAi = !args.includes('--no-human-ai');
const verbose = args.includes('--verbose');

function summary(world) {
  return world.players.map((p) => {
    const units = world.units.filter((u) => u.owner === p.index);
    const blds = world.buildings.filter((b) => b.owner === p.index);
    const s = world.stats[p.index];
    return `P${p.index}${p.defeated ? '(X)' : ''} cr=${Math.round(p.credits)} pw=${p.powerProduced}/${p.powerUsed} u=${units.length} b=${blds.length} harv=${Math.round(s.harvested)} k=${s.unitsKilled}/${s.buildingsKilled} lost=${s.unitsLost}/${s.buildingsLost}`;
  }).join(' | ');
}

const missions = which === 'all' ? MISSIONS : MISSIONS.filter((m) => String(m.id) === which);
for (const m of missions) {
  const world = createWorld(m, { difficulty, aiForHuman: humanAi });
  const ticks = Math.round(minutes * 60 * 60);
  const t0 = performance.now();
  let maxStep = 0;
  let maxUnits = 0;
  const eventCounts = {};
  for (let i = 0; i < ticks; i++) {
    const s = performance.now();
    world.step();
    maxStep = Math.max(maxStep, performance.now() - s);
    maxUnits = Math.max(maxUnits, world.units.length);
    for (const e of world.drainEvents()) {
      eventCounts[e.type] = (eventCounts[e.type] || 0) + 1;
      if (verbose && ['message', 'missionWon', 'missionLost', 'playerDefeated'].includes(e.type)) console.log(`  [${world.time.toFixed(0)}s] ${e.type} ${e.text ?? e.player ?? ''}`);
    }
    if (verbose && i % (60 * 60) === 0) console.log(`  t=${(i / 60).toFixed(0)}s ${summary(world)}`);
    if (world.mission.status !== 'running') break;
  }
  const elapsed = performance.now() - t0;
  console.log(`M${m.id} ${m.planet.padEnd(11)} ${world.mission.status.padEnd(7)} t=${world.time.toFixed(0)}s avgStep=${(elapsed / world.tick).toFixed(3)}ms maxStep=${maxStep.toFixed(1)}ms maxUnits=${maxUnits}`);
  console.log(`   ${summary(world)}`);
  if (verbose) console.log('   events', JSON.stringify(eventCounts));
}
