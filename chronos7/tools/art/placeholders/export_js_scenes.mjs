// Renders the scenes of the previous browser version (../zeitmaschine) as placeholder art for the Godot rooms.
// For every scene: the base picture, one picture per progress flag the scene's drawing reads (so the Godot
// room can toggle exactly the pixels that change), and the hotspot rectangles. Read-only use of the old repo:
// its src/ is copied to a temp dir, where the brass ramp (b0..b4, the old steampunk machine) is swapped for the
// white/grey composite ramp of the new, sleek CHRONOS-7.
//   node tools/art/placeholders/export_js_scenes.mjs /home/user/zeitmaschine out_dir
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

const [oldRepo, outDir] = process.argv.slice(2);
const HULL = { b0: '#2b2f39', b1: '#5e636d', b2: '#868b95', b3: '#b7bcc4', b4: '#e4e7ec' };
const repo = fs.mkdtempSync(path.join(os.tmpdir(), 'chronos-js-'));
fs.cpSync(path.join(oldRepo, 'src'), path.join(repo, 'src'), { recursive: true });
fs.writeFileSync(path.join(repo, 'package.json'), JSON.stringify({ type: 'module' }));
const palettePath = path.join(repo, 'src', 'gfx', 'palette.js');
let palette = fs.readFileSync(palettePath, 'utf8');
for (const [k, v] of Object.entries(HULL)) palette = palette.replace(new RegExp(`${k}: '#[0-9a-f]{6}'`), `${k}: '${v}'`);
fs.writeFileSync(palettePath, palette);
const imp = (p) => import(pathToFileURL(path.join(repo, p)).href);
const { createContent } = await imp('src/content/index.js');
const { World } = await imp('src/core/World.js');
const { GameState } = await imp('src/core/GameState.js');
const { TimeMachine } = await imp('src/core/TimeMachine.js');
const { MachineView } = await imp('src/core/MachineView.js');
const { StateView } = await imp('src/core/StateView.js');
const { Surface } = await imp('src/gfx/Surface.js');
const { FramePipeline } = await imp('src/gfx/FramePipeline.js');
const { SCREEN } = await imp('src/gfx/screen.js');

const content = createContent();
const world = new World(content);
const T = 1.5;
fs.mkdirSync(outDir, { recursive: true });

function render(sceneId, flags, recorder) {
  const state = new GameState({ startScene: sceneId, startedAt: 0 });
  flags.forEach((f) => state.setFlag(f));
  const machine = new TimeMachine({ destinations: content.destinations, originId: content.originId, slotCount: content.coreSlots });
  const view = new StateView({ state, machine: new MachineView(machine), world });
  if (recorder) {
    const orig = view.flag.bind(view);
    view.flag = (k) => { recorder.add(k); return orig(k); };
  }
  const surface = new Surface(SCREEN.width, SCREEN.height);
  new FramePipeline().render(surface, world.scene(sceneId), T, view);
  const rgba = Buffer.alloc(surface.width * surface.height * 4);
  for (let i = 0; i < surface.data.length; i++) {
    const c = surface.data[i];
    rgba[i * 4] = c & 255; rgba[i * 4 + 1] = (c >>> 8) & 255; rgba[i * 4 + 2] = (c >>> 16) & 255; rgba[i * 4 + 3] = 255;
  }
  return rgba;
}

const index = {};
const ids = [...content.scenes.map((s) => s.id)].filter((id) => /^(jura|burg|station)\./.test(id));
for (const id of ids) {
  const flags = new Set();
  const base = render(id, [], flags);
  const safe = id.replace('.', '_');
  fs.writeFileSync(path.join(outDir, `${safe}.rgba`), base);
  const variants = {};
  [...flags].forEach((flag, i) => {
    const file = `${safe}__${i}.rgba`;
    fs.writeFileSync(path.join(outDir, file), render(id, [flag]));
    variants[flag] = file;
  });
  const scene = world.scene(id);
  index[id] = { base: `${safe}.rgba`, width: SCREEN.width, height: SCREEN.height, variants,
    hotspots: scene.hotspots.map((h) => ({ id: h.id, rect: h.rect })) };
}
fs.writeFileSync(path.join(outDir, 'index.json'), JSON.stringify(index, null, 1));
console.log(`${ids.length} Szenen exportiert → ${outDir}`);
fs.rmSync(repo, { recursive: true, force: true });
