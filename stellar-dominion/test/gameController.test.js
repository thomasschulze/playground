// Drives GameController hotkeys with stubs for the world, audio and input. Guards against
// regressions like an identifier used without import (the controller's hotkey branches
// only run on key presses, so a missing import only shows up here or in play).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { GameController } from '../src/ui/game/GameController.js';
import { Selection } from '../src/ui/game/Selection.js';
import { Camera } from '../src/ui/game/Camera.js';
import { VIEW_W, VIEW_H } from '../src/ui/game/layout.js';
import { COMMAND } from '../src/data/protocol.js';

const unit = (id, type, owner = 0, x = 4, y = 4) => ({ id, kind: 'unit', type, owner, x, y });

function setup({ deployable = true, entities = [] } = {}) {
  const byId = new Map(entities.map((e) => [e.id, e]));
  const world = {
    getEntity: (id) => byId.get(id) || null,
    canDeploy: () => deployable,
    baseCenter: () => ({ x: 20, y: 20 }),
    unitsInRect: (x0, y0, x1, y1, owner) => entities.filter((e) => e.kind === 'unit' && (owner === undefined || e.owner === owner)
      && e.x >= x0 && e.x <= x1 && e.y >= y0 && e.y <= y1),
    pick: () => null,
    isVisible: () => true,
    areEnemies: (a, b) => a !== b,
    canAttack: () => true,
    canEnter: () => false,
    isExplored: () => true,
    map: { w: 64, h: 64, resource: new Uint16Array(64 * 64) },
  };
  const sounds = [];
  const audio = new Proxy({}, { get: (_t, name) => () => sounds.push(name) });
  const issued = [];
  const camera = new Camera(64, 64, VIEW_W, VIEW_H);
  const selection = new Selection(world, 0);
  const controller = new GameController({
    world, player: 0, camera, selection, audio,
    settings: { get: () => 1, set() {}, stepGameSpeed: () => 1 },
    input: { keys: new Set(), pointer: { x: 0, y: 0, inside: false } },
    issue: (cmd) => issued.push(cmd),
  });
  const key = (code, mods = {}) => controller.handle({ kind: 'keydown', code, key: '', ctrl: false, shift: false, alt: false, ...mods });
  return { controller, selection, camera, issued, sounds, key };
}

test('KeyS issues a stop command for the selected own units', () => {
  const tank = unit(1, 'tank'), enemy = unit(2, 'tank', 1);
  const { selection, issued, sounds, key } = setup({ entities: [tank, enemy] });
  selection.set([1]);
  assert.equal(key('KeyS'), true);
  assert.deepEqual(issued, [{ type: COMMAND.STOP, ids: [1] }]);
  assert.deepEqual(sounds, ['uiAckMove']);
  // foreign selection: nothing to stop
  selection.set([2]);
  key('KeyS');
  assert.equal(issued.length, 1);
});

test('KeyD deploys a selected MCV when the sim allows it, else plays the error sound', () => {
  const mcv = unit(3, 'mcv');
  let s = setup({ entities: [mcv] });
  s.selection.set([3]);
  assert.equal(s.key('KeyD'), true);
  assert.deepEqual(s.issued, [{ type: COMMAND.DEPLOY, id: 3 }]);

  s = setup({ entities: [mcv], deployable: false });
  s.selection.set([3]);
  s.key('KeyD');
  assert.deepEqual(s.issued, []);
  assert.deepEqual(s.sounds, ['uiError']);
});

test('KeyA enters attack-move mode; Escape leaves it', () => {
  const { controller, selection, key } = setup({ entities: [unit(1, 'tank')] });
  key('KeyA');
  assert.equal(controller.modeName, 'normal', 'no units selected: stays normal');
  selection.set([1]);
  key('KeyA');
  assert.equal(controller.modeName, 'attackMove');
  assert.equal(key('Escape'), true);
  assert.equal(controller.modeName, 'normal');
});

test('control groups, H and Space move the camera / selection', () => {
  const a = unit(1, 'tank', 0, 30, 30), b = unit(2, 'trooper', 0, 32, 30);
  const { controller, selection, camera, key } = setup({ entities: [a, b] });
  selection.set([1, 2]);
  key('Digit1', { ctrl: true });
  selection.clear();
  key('Digit1');
  assert.deepEqual([...selection.ids].sort(), [1, 2]);
  const before = camera.x;
  key('Digit1'); // double tap → centre on the group
  assert.notEqual(camera.x, before);

  key('KeyH');
  const base = camera.viewTiles;
  assert.ok(Math.abs(base.x + base.w / 2 - 20) < 1.5, 'H centres on the base');

  controller.noteAlert(50, 50);
  key('Space');
  const v = camera.viewTiles;
  assert.ok(Math.abs(v.x + v.w / 2 - 50) < 1.5, 'Space jumps to the last alert');
});

test('box selection skips scripted units (beasts, dropships)', () => {
  const tank = unit(1, 'tank', 0, 2, 2), ship = unit(9, 'dropship', 0, 3, 2);
  const { controller, selection } = setup({ entities: [tank, ship] });
  controller.handle({ kind: 'pointerdown', button: 0, x: 10, y: 10 });
  controller.handle({ kind: 'pointermove', x: 200, y: 200 });
  controller.handle({ kind: 'pointerup', button: 0, x: 200, y: 200 });
  assert.deepEqual([...selection.ids], [1]);
});
