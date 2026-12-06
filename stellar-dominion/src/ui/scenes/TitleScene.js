// Title screen: animated starfield, rotating planet, beveled logo and the main menu.
// The very first visit shows a "click to start" gate which unlocks Web Audio.

import { Scene } from './Scene.js';
import { Backdrop } from '../common/Backdrop.js';
import { Logo } from '../common/Logo.js';
import { dimScreen, drawWindow } from '../common/frames.js';
import { Button, WidgetGroup } from '../widgets/widgets.js';
import { SCREEN_W, SCREEN_H } from '../../data/constants.js';
import { SCENE } from './sceneNames.js';

const MENU_W = 168;

export class TitleScene extends Scene {
  constructor(services) {
    super(services);
    const { gfx, audio } = services;
    this.backdrop = new Backdrop(gfx, { seed: 3, tint: '#2a1a4e', drift: 3 });
    this.logo = new Logo(gfx);
    this.gate = !audio.unlocked;
    this.confirmReset = false;
    const feedback = { hover: () => audio.uiHover(), click: () => audio.uiClick() };
    this.menu = new WidgetGroup(feedback);
    this.confirm = new WidgetGroup(feedback);
    this.ships = [];
    this._buildMenu();
  }

  _buildMenu() {
    const { scenes, progress } = this.services;
    const x = 320 - MENU_W / 2;
    let y = 176;
    const add = (label, onClick, visible = true) => {
      const b = this.menu.add(new Button({ x, y, w: MENU_W, h: 18, label, onClick, visible }));
      if (b.visible) y += 21;
      return b;
    };
    add('Kampagne fortsetzen', () => scenes.go(SCENE.GALAXY), progress.started);
    add('Neue Kampagne', () => {
      if (progress.started) { this.confirmReset = true; return; }
      progress.reset();
      scenes.go(SCENE.GALAXY);
    });
    add('Missionswahl', () => scenes.go(SCENE.MISSION_SELECT));
    add('Optionen', () => scenes.go(SCENE.OPTIONS, { back: SCENE.TITLE }));
    add('Steuerung', () => scenes.go(SCENE.HELP, { back: SCENE.TITLE }));
    add('Credits', () => scenes.go(SCENE.CREDITS, { back: SCENE.TITLE }));
    this.menu.focus = this.menu.widgets.find((w) => w.visible) || null;

    this.confirm.add(new Button({ x: 236, y: 196, w: 80, h: 18, label: 'Ja', onClick: () => { progress.reset(); this.confirmReset = false; scenes.go(SCENE.GALAXY); } }));
    this.confirm.add(new Button({ x: 324, y: 196, w: 80, h: 18, label: 'Abbrechen', onClick: () => { this.confirmReset = false; } }));
  }

  enter() {
    if (!this.gate) this.services.audio.music.play('menu');
  }

  update(dt) {
    super.update(dt);
    this.backdrop.update(dt);
    this.menu.update(dt);
    this.confirm.update(dt);
    if (Math.random() < dt * 0.12 && this.ships.length < 2) {
      const left = Math.random() < 0.5;
      this.ships.push({ x: left ? -30 : 670, y: 40 + Math.random() * 120, vx: (left ? 1 : -1) * (24 + Math.random() * 18) });
    }
    for (const s of this.ships) s.x += s.vx * dt;
    this.ships = this.ships.filter((s) => s.x > -40 && s.x < 680);
  }

  draw(ctx) {
    const { gfx } = this.services;
    const c = gfx.palette;
    this.backdrop.draw(ctx);
    const planet = gfx.planet('desert', 240, this.time * 0.05);
    ctx.drawImage(planet, SCREEN_W - planet.width * 0.72, SCREEN_H - planet.height * 0.62);
    const moon = gfx.planet('moon', 36, this.time * 0.12);
    ctx.drawImage(moon, 78, 250);
    for (const s of this.ships) {
      gfx.unitSprite('dropship', 'blue', { facing: s.vx > 0 ? 0 : Math.PI, frame: Math.floor(this.time * 10) % 2 }).draw(ctx, s.x, s.y);
    }
    this.logo.draw(ctx, 320, 22, this.time);
    gfx.font.draw(ctx, 'DIE EROBERUNG DER RANDWELTEN', 320, 138, { color: c.cyan, align: 'center', shadow: '#05070a' });

    if (this.gate) {
      if (Math.floor(this.time * 1.6) % 2 === 0) {
        gfx.font.draw(ctx, 'KLICKEN ODER TASTE DRÜCKEN', 320, 230, { color: c.white, align: 'center', shadow: '#05070a', scale: 2 });
      }
    } else {
      gfx.ui.panel(ctx, 320 - MENU_W / 2 - 8, 168, MENU_W + 16, this._menuHeight() + 12, 'dark');
      this.menu.draw(ctx, gfx);
    }
    gfx.font.draw(ctx, 'V1.0  ·  INSPIRIERT VON DUNE II UND COMMAND & CONQUER', 6, 349, { color: c.grey, shadow: '#05070a' });
    if (!this.services.storagePersistent) {
      gfx.font.draw(ctx, 'Speicher nicht verfügbar – Missionscodes notieren!', 634, 349, { color: c.amberDim, align: 'right', shadow: '#05070a' });
    }
    if (this.confirmReset) {
      dimScreen(ctx, 0.55);
      const r = drawWindow(ctx, gfx, 200, 140, 240, 84, 'NEUE KAMPAGNE');
      gfx.font.draw(ctx, 'Bisherigen Fortschritt verwerfen?', 320, r.y + 4, { color: c.text, align: 'center' });
      this.confirm.draw(ctx, gfx);
    }
  }

  _menuHeight() {
    return this.menu.widgets.filter((w) => w.visible).length * 21 - 3;
  }

  onInput(ev) {
    if (this.gate) {
      if (ev.kind === 'pointerdown' || ev.kind === 'keydown') {
        this.services.audio.unlock();
        this.services.audio.music.play('menu');
        this.services.audio.uiConfirm();
        this.gate = false;
      }
      return;
    }
    if (this.confirmReset) {
      if (ev.kind === 'keydown' && ev.code === 'Escape') { this.confirmReset = false; return; }
      this.confirm.handle(ev);
      return;
    }
    this.menu.handle(ev);
  }
}
