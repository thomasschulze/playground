// The battlefield. Composes the mission session (world, renderer, sound), camera,
// selection, input controller, sidebar, HUD, message log and pause menu, and drives the
// fixed-step simulation clock. Detects mission end and hands over to the debriefing.

import { Scene } from './Scene.js';
import { GameSession } from '../game/GameSession.js';
import { Camera } from '../game/Camera.js';
import { Selection } from '../game/Selection.js';
import { GameController } from '../game/GameController.js';
import { Sidebar } from '../game/Sidebar.js';
import { Hud } from '../game/Hud.js';
import { MessageLog } from '../game/MessageLog.js';
import { PauseMenu } from '../game/PauseMenu.js';
import { rateMission } from '../game/missionRating.js';
import { VIEW_W, VIEW_H } from '../game/layout.js';
import { dimScreen } from '../common/frames.js';
import { EVENT, COMMAND, MESSAGE_KIND, MISSION_STATUS } from '../../data/protocol.js';
import { UNITS } from '../../data/units.js';
import { BUILDINGS } from '../../data/buildings.js';
import { SCENE } from './sceneNames.js';

const PLAYER = 0;
const END_DELAY = 4.5;

/** Warning shown when an MCV cannot unfold; the footprint comes from the data tables. */
function deployFailedText() {
  const [w, h] = BUILDINGS[UNITS.mcv.deploysTo].size;
  return `Aufbau hier nicht möglich – freie, feste Fläche (${w}x${h}) benötigt.`;
}

export class GameScene extends Scene {
  /** @param {import('./Scene.js').Services} services @param {import('./sceneNames.js').MissionParams} params */
  constructor(services, { missionId }) {
    super(services);
    this.missionId = missionId;
    this.mission = services.missions.find((m) => m.id === missionId);
    this.paused = false;
    this.ending = null;
    this.lossReason = '';
    this._unsubscribe = [];
  }

  enter() {
    const { gfx, audio, settings, input } = this.services;
    const camera = new Camera(this.mission.mapSize, this.mission.mapSize, VIEW_W, VIEW_H);
    this.camera = camera;
    this.session = new GameSession({
      mission: this.mission, difficulty: settings.get('difficulty'), gfx, audio, player: PLAYER,
      getViewTiles: () => camera.viewTiles,
    });
    const world = this.session.world;
    this.world = world;
    const zone = world.map.zones[PLAYER];
    camera.centerOnTile(zone.x + 0.5, zone.y + 0.5);
    this.selection = new Selection(world, PLAYER);
    const issue = (cmd) => world.issue(PLAYER, cmd);
    this.controller = new GameController({ world, player: PLAYER, camera, selection: this.selection, audio, settings, input, issue });
    this.sidebar = new Sidebar({
      gfx, audio, world, renderer: this.session.renderer, player: PLAYER, camera,
      actions: {
        build: (item) => issue({ type: COMMAND.BUILD, item }),
        cancel: (item) => issue({ type: COMMAND.CANCEL, item }),
        place: (item) => this.controller.startPlacement(item, () => this._structureReady(item)),
        tool: (tool) => this.controller.toggleTool(tool),
        activeTool: () => this.controller.modeName,
        menu: () => this._openMenu(),
        centerOn: (tx, ty) => camera.centerOnTile(tx, ty),
      },
    });
    this.hud = new Hud(gfx);
    this.log = new MessageLog(gfx.font);
    this.pauseMenu = new PauseMenu({
      gfx, audio, settings, mission: () => world.mission,
      actions: {
        resume: () => this._closeMenu(),
        restart: () => this.services.scenes.go(SCENE.GAME, { missionId: this.missionId }),
        abandon: () => this.services.scenes.go(SCENE.GALAXY),
      },
    });
    this._unsubscribe.push(this.session.onEvent((e) => this._onEvent(e)));
    this._unsubscribe.push(audio.voice.onLine((line) => { if (line.priority >= 1) this.log.add(line.text, 'voice'); }));
    audio.music.play(this.mission.biome);
    this.services.debug?.attach(this);
  }

  exit() {
    for (const off of this._unsubscribe) off();
    this._unsubscribe = [];
    this.services.debug?.detach(this);
  }

  _structureReady(item) {
    return this.world.buildOptions(PLAYER).some((o) => o.item === item && o.ready);
  }

  _openMenu() {
    this.pauseMenu.show();
  }

  _closeMenu() {
    this.pauseMenu.hide();
  }

  get halted() {
    return this.pauseMenu.open || this.paused;
  }

  _onEvent(e) {
    switch (e.type) {
      case EVENT.MESSAGE_POSTED:
        this.log.add(e.text, e.kind || MESSAGE_KIND.HINT);
        break;
      case EVENT.UNDER_ATTACK:
        if (e.owner === PLAYER) { this.sidebar.ping(e.x, e.y); this.controller.noteAlert(e.x, e.y); }
        break;
      case EVENT.BEAST_SURFACED:
        if (this.world.isVisible(PLAYER, e.x, e.y)) { this.sidebar.ping(e.x, e.y); this.controller.noteAlert(e.x, e.y); }
        break;
      case EVENT.OBJECTIVE_COMPLETED: {
        const o = this.world.mission.objectives[e.index];
        if (o) this.log.add(`Ziel erfüllt: ${o.text}`, MESSAGE_KIND.OBJECTIVE);
        break;
      }
      case EVENT.DEPLOY_FAILED:
        if (e.owner === PLAYER) { this.log.add(deployFailedText(), MESSAGE_KIND.WARNING); this.services.audio.voice.say('cannot_place'); }
        break;
      case EVENT.DROPSHIP_LANDED:
        if (e.owner === PLAYER) this.controller.noteAlert(e.x, e.y);
        break;
      case EVENT.MISSION_LOST:
        this.lossReason = e.reason || '';
        break;
      default:
        break;
    }
  }

  update(dt) {
    super.update(dt);
    const { settings } = this.services;
    if (this.halted) {
      if (this.pauseMenu.open) this.pauseMenu.update(dt);
      this.session.idle();
      return;
    }
    this.controller.update(dt);
    this.session.advance(dt, settings.get('gameSpeed'));
    this.session.idle();
    this.sidebar.update(dt);
    this.log.update(dt);
    this._checkEnd(dt);
  }

  _checkEnd(dt) {
    const status = this.session.status;
    if (status === MISSION_STATUS.RUNNING) return;
    if (!this.ending) {
      this.ending = { status, t: 0 };
      this.controller.resetMode();
    }
    this.ending.t += dt;
    if (this.ending.t >= END_DELAY) this._finishMission();
  }

  _finishMission() {
    if (this.ending.done) return;
    this.ending.done = true;
    const won = this.ending.status === MISSION_STATUS.WON;
    const stats = { ...this.world.stats[PLAYER] };
    const rating = rateMission(stats, won);
    if (won) this.services.progress.conquer(this.missionId, rating);
    this.services.scenes.go(SCENE.DEBRIEF, { missionId: this.missionId, won, stats, rating, time: this.world.time, reason: this.lossReason || '' });
  }

  draw(ctx) {
    const { gfx, settings } = this.services;
    ctx.save();
    ctx.beginPath();
    ctx.rect(0, 0, VIEW_W, VIEW_H);
    ctx.clip();
    this.session.renderer.draw(ctx, this.camera.viewPixels, {
      player: PLAYER,
      selection: this.selection.ids,
      hoverId: this.controller.hoverId,
      placement: this.halted ? null : this.controller.placementOverlay(),
      time: this.time,
    });
    this.controller.drawOverlay(ctx, gfx.palette);
    this.hud.draw(ctx, { mission: this.world.mission, selection: this.selection.liveEntities(), speed: settings.get('gameSpeed'), paused: this.paused && !this.pauseMenu.open, time: this.time });
    this.log.draw(ctx, 8, VIEW_H - 8);
    if (this.ending) this._drawEndBanner(ctx);
    ctx.restore();
    this.sidebar.draw(ctx);
    if (!this.pauseMenu.open) this.sidebar.drawTooltip(ctx);
    if (this.pauseMenu.open) this.pauseMenu.draw(ctx);
  }

  _drawEndBanner(ctx) {
    const { gfx } = this.services;
    const c = gfx.palette;
    const won = this.ending.status === MISSION_STATUS.WON;
    const k = Math.min(1, this.ending.t / 0.6);
    dimScreen(ctx, 0.35 * k);
    const h = Math.round(46 * k);
    ctx.fillStyle = 'rgba(4,6,10,0.85)';
    ctx.fillRect(0, VIEW_H / 2 - h / 2, VIEW_W, h);
    ctx.fillStyle = won ? c.amber : c.red;
    ctx.fillRect(0, VIEW_H / 2 - h / 2, VIEW_W, 1);
    ctx.fillRect(0, VIEW_H / 2 + h / 2, VIEW_W, 1);
    if (k >= 1) gfx.font.draw(ctx, won ? 'MISSION ERFÜLLT' : 'MISSION GESCHEITERT', VIEW_W / 2, VIEW_H / 2 - 13, { color: won ? c.amber : c.red, align: 'center', scale: 3, shadow: '#05070a' });
  }

  onInput(ev) {
    if (this.pauseMenu.open) { this.pauseMenu.handle(ev); return; }
    if (this.ending) return;
    if (ev.kind === 'keydown' && this._sceneKey(ev)) return;
    if (this.paused) return;
    if (this.sidebar.handle(ev)) return;
    this.controller.handle(ev);
  }

  /** Scene-level hotkeys (menu, pause, speed, help). */
  _sceneKey(ev) {
    const { settings, audio } = this.services;
    switch (ev.code) {
      case 'Escape':
        if (this.controller.handle(ev)) return true;
        this._openMenu();
        return true;
      case 'KeyP':
        this.paused = !this.paused;
        audio.uiClick();
        return true;
      case 'F1':
        this._openMenu();
        this.pauseMenu.page = 'help';
        return true;
      case 'Equal': case 'NumpadAdd': case 'BracketRight':
        settings.stepGameSpeed(1); audio.uiClick();
        return true;
      case 'Minus': case 'NumpadSubtract': case 'Slash':
        settings.stepGameSpeed(-1); audio.uiClick();
        return true;
      default:
        return false;
    }
  }

  cursor() {
    if (this.pauseMenu.open || this.ending) return 'default';
    if (this.services.input.pointer.x >= VIEW_W) return 'default';
    return this.controller.cursor();
  }
}
