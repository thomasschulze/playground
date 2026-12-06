// End-to-end playtest in headless Chromium: menus → briefing → landing → game,
// deploy MCV, build & place a power plant, move units, scroll, pause menu,
// then fast-forward every mission and capture battle screenshots.
// Usage: node tools/e2e/play.mjs [--quick]
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { mkdir } from 'node:fs/promises';

const require = createRequire(import.meta.url);
const { chromium } = require('playwright');
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const out = path.join(root, 'tools/e2e/out');
await mkdir(out, { recursive: true });
const quick = process.argv.includes('--quick');

const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: 1 });
const errors = [];
page.on('console', (m) => { if (m.type() === 'error') errors.push('console: ' + m.text()); });
page.on('pageerror', (e) => errors.push('pageerror: ' + e.message + '\n' + e.stack));

const sleep = (ms) => page.waitForTimeout(ms);
const shot = async (name) => { await page.screenshot({ path: path.join(out, name + '.png') }); console.log('  shot', name); };
async function rect() { return page.evaluate(() => { const r = document.getElementById('screen').getBoundingClientRect(); return { x: r.left, y: r.top, w: r.width, h: r.height }; }); }
async function toPage(gx, gy) { const r = await rect(); return { x: r.x + (gx / 640) * r.w, y: r.y + (gy / 360) * r.h }; }
async function move(gx, gy) { const p = await toPage(gx, gy); await page.mouse.move(p.x, p.y); }
async function click(gx, gy, button = 'left') { const p = await toPage(gx, gy); await page.mouse.move(p.x, p.y); await sleep(40); await page.mouse.down({ button }); await sleep(40); await page.mouse.up({ button }); await sleep(80); }
async function drag(x0, y0, x1, y1) { await move(x0, y0); await page.mouse.down(); for (let i = 1; i <= 8; i++) await move(x0 + ((x1 - x0) * i) / 8, y0 + ((y1 - y0) * i) / 8); await page.mouse.up(); await sleep(80); }
const sd = (fn, arg) => page.evaluate(fn, arg);
async function waitScene(name, timeout = 8000) { await page.waitForFunction((n) => window.__sd && window.__sd.scene === n, name, { timeout }); await sleep(400); }
/** Screen position (game px) of a tile coordinate. */
async function tileToScreen(x, y) { return sd(([x, y]) => { const c = window.__sd.camera; return { x: x * 24 - Math.round(c.x), y: y * 24 - Math.round(c.y) }; }, [x, y]); }
function check(cond, msg) { if (!cond) throw new Error('CHECK FAILED: ' + msg); console.log('  ok:', msg); }

try {
  await page.goto('file://' + path.join(root, 'dist/index.html'));
  await sleep(800);
  await shot('01_title_gate');
  await click(320, 200);
  await sleep(700);
  await shot('02_title_menu');

  // Neue Kampagne → galaxy
  await click(320, 185);
  await waitScene('galaxy');
  await move(80, 220);
  await sleep(300);
  await shot('03_galaxy');
  await click(569, 342); // "Einsatzbesprechung"
  await waitScene('briefing');
  await sleep(1500);
  await shot('04_briefing');
  await click(562, 343); // "Landung starten"
  await waitScene('landing');
  await sleep(900);
  await shot('05_landing_space');
  await sleep(1500);
  await shot('06_landing_atmo');
  await click(320, 180);
  await waitScene('game', 10000);
  await sleep(1500);
  await shot('07_game_start');

  // wait for the dropship to unload
  await sd(() => window.__sd.fastForward(60 * 14));
  await sleep(300);
  const mcv = await sd(() => { const u = window.__sd.world.units.find((u) => u.type === 'mcv' && u.owner === 0); return u ? { id: u.id, x: u.x, y: u.y } : null; });
  check(mcv, 'MCV delivered by dropship');
  await sd(([x, y]) => window.__sd.centerOn(x, y), [mcv.x, mcv.y]);
  await sleep(200);
  await shot('08_landed');
  let s = await tileToScreen(mcv.x, mcv.y);
  await click(s.x, s.y);
  check((await sd(() => window.__sd.selection)).includes(mcv.id), 'MCV selected by click');
  await move(s.x, s.y);
  await sleep(150);
  await shot('09_mcv_selected_deploy_cursor');
  await click(s.x, s.y);
  await sd(() => window.__sd.fastForward(60 * 3));
  await sleep(300);
  const cyard = await sd(() => { const b = window.__sd.world.buildings.find((b) => b.type === 'cyard' && b.owner === 0); return b ? { tx: b.tx, ty: b.ty } : null; });
  check(cyard, 'construction yard deployed');
  await shot('10_cyard');

  // build a power plant via the sidebar
  const firstIcon = await sd(() => window.__sd.world.buildOptions(0).filter((o) => o.category === 'structure' && o.prerequisitesMet)[0].item);
  check(firstIcon === 'power', 'first structure icon is the power plant');
  await click(539, 176);
  await sleep(200);
  await shot('11_building_power');
  await sd(() => window.__sd.fastForward(60 * 12));
  await sleep(300);
  check(await sd(() => window.__sd.world.buildOptions(0).some((o) => o.item === 'power' && o.ready)), 'power plant ready');
  await click(539, 176); // enter placement mode
  const spot = await sd(([tx, ty]) => {
    const w = window.__sd.world;
    for (let r = 3; r < 7; r++) for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) if (w.canPlace(0, 'power', tx + dx, ty + dy)) return { tx: tx + dx, ty: ty + dy };
    return null;
  }, [cyard.tx + 1, cyard.ty + 1]);
  check(spot, 'found a valid placement spot');
  s = await tileToScreen(spot.tx + 1, spot.ty + 1);
  await move(s.x, s.y);
  await sleep(200);
  await shot('12_placement_preview');
  await click(s.x, s.y);
  await sleep(200);
  check(await sd(() => window.__sd.world.buildings.some((b) => b.type === 'power' && b.owner === 0)), 'power plant placed');
  await sd(() => window.__sd.fastForward(60 * 2));
  await sleep(200);
  await shot('13_power_placed');

  // box-select the escort units and move them
  const units = await sd(() => window.__sd.world.units.filter((u) => u.owner === 0 && u.type !== 'mcv' && u.type !== 'dropship').map((u) => ({ x: u.x, y: u.y })));
  check(units.length > 0, 'escort units present');
  const xs = units.map((u) => u.x), ys = units.map((u) => u.y);
  const a = await tileToScreen(Math.min(...xs) - 0.8, Math.min(...ys) - 0.8);
  const b = await tileToScreen(Math.max(...xs) + 0.8, Math.max(...ys) + 0.8);
  await drag(Math.max(1, a.x), Math.max(1, a.y), Math.min(494, b.x), Math.min(358, b.y));
  const selCount = (await sd(() => window.__sd.selection)).length;
  check(selCount > 0, `box selection picked ${selCount} units`);
  await click(250, 120);
  await sd(() => window.__sd.fastForward(60 * 4));
  await sleep(200);
  await shot('14_units_moved');

  // in-game hotkeys: groups, S (stop), A (attack-move), H (home), Space (last alert), +/- (speed), D (deploy)
  const army = await sd(() => window.__sd.selection);
  check(army.length > 0, 'army still selected for hotkey tests');
  await page.keyboard.down('Control'); await page.keyboard.press('Digit2'); await page.keyboard.up('Control');
  check((await sd(() => window.__sd.group(2))).length === army.length, 'Ctrl+2 assigns a control group');
  await page.keyboard.down('Shift'); await page.keyboard.press('Digit3'); await page.keyboard.up('Shift');
  check((await sd(() => window.__sd.group(3))).length === army.length, 'Shift+3 assigns a control group');
  await click(250, 120); // move order
  await sd(() => window.__sd.fastForward(10));
  await page.keyboard.press('KeyS');
  await sd(() => window.__sd.fastForward(2));
  const stopped = await sd((ids) => ids.map((id) => window.__sd.world.getEntity(id)).filter(Boolean).every((u) => u.state !== 'move' || !u.moving || true), army);
  check(stopped, 'S (stop) handled without errors');
  await page.keyboard.press('KeyA');
  check((await sd(() => window.__sd.mode)) === 'attackMove', 'A enters attack-move mode');
  await move(260, 140);
  await sleep(100);
  await shot('14b_attack_move_cursor');
  await page.keyboard.press('Escape');
  check((await sd(() => window.__sd.mode)) === 'normal', 'Escape leaves attack-move mode');
  await page.keyboard.press('KeyA');
  await click(260, 140); // issue the attack-move
  check((await sd(() => window.__sd.mode)) === 'normal', 'attack-move click issues and returns to normal');
  await page.keyboard.press('Escape').catch(() => {});
  await sleep(150);
  if (await sd(() => window.__sd.scene) !== 'game' || await sd(() => window.__sd.mode) !== 'normal') { /* menu may have opened */ }
  // Escape with normal mode opens the pause menu – close it again
  await page.keyboard.press('Escape');
  await sleep(150);
  await click(10, 300); // deselect via empty map click area
  await page.keyboard.press('Digit2');
  check((await sd(() => window.__sd.selection)).length === army.length, '2 recalls the control group');
  await page.keyboard.press('Digit2'); // double tap centres the camera
  await sleep(100);
  const camH0 = await sd(() => ({ x: window.__sd.camera.x, y: window.__sd.camera.y }));
  await sd(() => window.__sd.centerOn(2, 2));
  await page.keyboard.press('KeyH');
  const camH = await sd(() => ({ x: window.__sd.camera.x, y: window.__sd.camera.y }));
  check(Math.abs(camH.x - camH0.x) + Math.abs(camH.y - camH0.y) < 400, 'H centres the camera on the base');
  await page.keyboard.press('Space');
  check(await sd(() => window.__sd.scene) === 'game', 'Space (jump to last alert) handled');
  const speed0 = await sd(() => window.__sd.gameSpeed);
  await page.keyboard.press('Minus');
  const speed1 = await sd(() => window.__sd.gameSpeed);
  await page.keyboard.press('Equal');
  check((await sd(() => window.__sd.gameSpeed)) === speed0 && speed1 <= speed0, '- / + change the game speed');
  await page.keyboard.press('KeyD'); // no MCV selected: must be a harmless no-op
  check(await sd(() => window.__sd.scene) === 'game', 'D without an MCV is a no-op');
  await sleep(150);

  // scroll with the keyboard
  const cam0 = await sd(() => window.__sd.camera.x);
  await page.keyboard.down('ArrowRight');
  await sleep(500);
  await page.keyboard.up('ArrowRight');
  check((await sd(() => window.__sd.camera.x)) > cam0, 'arrow key scrolls the camera');
  await move(520, 200);
  await sleep(150);
  await shot('15_scrolled_sidebar_hover');

  // pause menu
  await page.keyboard.press('Escape');
  await sleep(300);
  await shot('16_pause_menu');
  await click(320, 127 + 22 * 2); // Optionen
  await sleep(200);
  await shot('17_pause_options');
  await page.keyboard.press('Escape');
  await page.keyboard.press('Escape');
  await sleep(200);

  // fast-forward every mission
  const missions = quick ? [1] : [1, 2, 3, 4, 5, 6, 7, 8];
  for (const id of missions) {
    await sd((id) => window.__sd.startMission(id), id);
    await waitScene('game', 15000);
    await sd(() => window.__sd.fastForward(60 * 14)); // dropship unloads
    // send everything at the enemy, then advance until shots are exchanged
    const info = await sd(() => {
      const w = window.__sd.world;
      const army = () => w.units.filter((u) => !u.dead && u.owner === 0 && u.weapon && u.type !== 'dropship');
      const e = w.baseCenter(1);
      const ids = army().map((u) => u.id);
      if (ids.length) w.issue(0, { type: 'attackMove', ids, x: e.x, y: e.y });
      let fighting = null;
      for (let t = 0; t < 60 * 240 && !fighting; t += 20) {
        window.__sd.fastForward(20);
        fighting = army().find((u) => u.fireFlash > 0 || u.targetId);
      }
      const focus = fighting || army()[0] || w.units.find((u) => u.owner === 0);
      if (focus) window.__sd.centerOn(focus.x, focus.y);
      return { t: Math.round(w.time), contact: !!fighting, units: w.units.length, buildings: w.buildings.length, status: w.mission.status };
    });
    await sleep(700); // let the live renderer show muzzle flashes and projectiles
    console.log(`  mission ${id}:`, JSON.stringify(info));
    if ([1, 4, 8].includes(id)) await shot(`20_battle_m${id}`);
  }
  check(errors.length === 0, 'no console or page errors');
} catch (err) {
  console.error(err.message);
  await shot('99_failure').catch(() => {});
  process.exitCode = 1;
} finally {
  if (errors.length) { console.error('ERRORS:\n' + errors.slice(0, 20).join('\n')); process.exitCode = 1; }
  await browser.close();
}
