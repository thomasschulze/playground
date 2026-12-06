// Composition root: creates display, persistence, settings, graphics, audio, input and
// the scene manager, registers all scenes and runs the frame loop.

import { Display } from './Display.js';
import { GameLoop } from './GameLoop.js';
import { SceneManager } from './SceneManager.js';
import { SafeStorage } from './SafeStorage.js';
import { Settings } from './Settings.js';
import { CampaignProgress } from './CampaignProgress.js';
import { DebugHook } from './DebugHook.js';
import { InputRouter } from '../ui/input/InputRouter.js';
import { TitleScene } from '../ui/scenes/TitleScene.js';
import { GalaxyScene } from '../ui/scenes/GalaxyScene.js';
import { BriefingScene } from '../ui/scenes/BriefingScene.js';
import { LandingScene } from '../ui/scenes/LandingScene.js';
import { GameScene } from '../ui/scenes/GameScene.js';
import { DebriefScene } from '../ui/scenes/DebriefScene.js';
import { MissionSelectScene } from '../ui/scenes/MissionSelectScene.js';
import { OptionsScene, HelpScene, CreditsScene } from '../ui/scenes/InfoScenes.js';
import { EndingScene } from '../ui/scenes/EndingScene.js';
import { createGraphics } from '../gfx/index.js';
import { createAudio } from '../audio/index.js';
import { MISSIONS } from '../data/missions.js';
import { SCREEN_W, SCREEN_H } from '../data/constants.js';
import { SCENE } from '../ui/scenes/sceneNames.js';

const AUDIO_KEYS = ['master', 'music', 'sfx', 'voice'];

export class App {
  /**
   * @param {HTMLCanvasElement} canvas
   * @param {Window} win
   */
  constructor(canvas, win) {
    this.win = win;
    this.display = new Display(canvas, win);
    const storage = new SafeStorage(win);
    this.settings = new Settings(storage);
    this.progress = new CampaignProgress(storage, MISSIONS.map((m) => m.id));
    this.gfx = createGraphics();
    this.audio = createAudio({ env: win });
    this._applyAudioSettings();
    this.settings.onChange((key) => { if (AUDIO_KEYS.includes(key) || key === 'voiceEnabled') this._applyAudioSettings(); });
    this.scenes = new SceneManager();
    this.input = new InputRouter(canvas, win, (x, y) => this.display.toGame(x, y), (ev) => this._onInput(ev));
    this.debug = new DebugHook();
    this.services = Object.freeze({
      gfx: this.gfx,
      audio: this.audio,
      settings: this.settings,
      progress: this.progress,
      scenes: this.scenes,
      input: this.input,
      missions: MISSIONS,
      storagePersistent: storage.persistent,
      debug: this.debug,
    });
    this._registerScenes();
    this.loop = new GameLoop(win, (dt) => this._frame(dt));
    win.__sd = this.debug.facade(this);
  }

  _registerScenes() {
    const s = this.services;
    const scenes = {
      [SCENE.TITLE]: () => new TitleScene(s),
      [SCENE.GALAXY]: () => new GalaxyScene(s),
      [SCENE.BRIEFING]: (p) => new BriefingScene(s, p),
      [SCENE.LANDING]: (p) => new LandingScene(s, p),
      [SCENE.GAME]: (p) => new GameScene(s, p),
      [SCENE.DEBRIEF]: (p) => new DebriefScene(s, p),
      [SCENE.MISSION_SELECT]: () => new MissionSelectScene(s),
      [SCENE.OPTIONS]: (p) => new OptionsScene(s, p),
      [SCENE.HELP]: (p) => new HelpScene(s, p),
      [SCENE.CREDITS]: (p) => new CreditsScene(s, p),
      [SCENE.ENDING]: () => new EndingScene(s),
    };
    for (const [name, factory] of Object.entries(scenes)) this.scenes.register(name, factory);
  }

  _applyAudioSettings() {
    const v = {};
    for (const k of AUDIO_KEYS) v[k] = this.settings.get(k);
    this.audio.setVolumes(v);
    this.audio.voice.setEnabled(this.settings.get('voiceEnabled'));
  }

  start() {
    this.scenes.go(SCENE.TITLE, {}, { instant: true });
    this.loop.start();
  }

  _onInput(ev) {
    if (!this.audio.unlocked && (ev.kind === 'pointerdown' || ev.kind === 'keydown')) this.audio.unlock();
    this.scenes.input(ev);
  }

  _frame(dt) {
    const ctx = this.display.ctx;
    this.scenes.update(dt);
    ctx.imageSmoothingEnabled = false;
    this.scenes.draw(ctx, SCREEN_W, SCREEN_H);
    const p = this.input.pointer;
    if (p.inside && p.type === 'mouse') this.gfx.ui.cursor(ctx, this.scenes.cursor(), p.x, p.y, this.scenes.current ? this.scenes.current.time : 0);
  }
}
