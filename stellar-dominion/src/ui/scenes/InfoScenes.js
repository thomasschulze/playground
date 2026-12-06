// Simple information screens reachable from the title: options, controls, credits.
// Each returns to the scene named in `params.back`.

import { Scene } from './Scene.js';
import { Backdrop } from '../common/Backdrop.js';
import { drawWindow } from '../common/frames.js';
import { addOptionWidgets } from '../common/OptionsPanel.js';
import { drawHelp } from '../common/helpContent.js';
import { Button, WidgetGroup } from '../widgets/widgets.js';
import { SCREEN_H } from '../../data/constants.js';
import { SCENE } from './sceneNames.js';

class InfoScene extends Scene {
  /** @param {import('./Scene.js').Services} services @param {import('./sceneNames.js').InfoParams} [params] */
  constructor(services, { back = SCENE.TITLE } = {}) {
    super(services);
    const { gfx, audio } = services;
    this.back = back;
    this.backdrop = new Backdrop(gfx, { seed: 5, tint: '#22203e', drift: 3 });
    this.ui = new WidgetGroup({ hover: () => audio.uiHover(), click: () => audio.uiClick() });
  }

  _addBack(x, y) {
    const b = this.ui.add(new Button({ x, y, w: 100, h: 18, label: 'Zurück', onClick: () => this.services.scenes.go(this.back) }));
    this.ui.focus = b;
  }

  update(dt) {
    super.update(dt);
    this.backdrop.update(dt);
    this.ui.update(dt);
  }

  onInput(ev) {
    if (this.ui.handle(ev)) return;
    if (ev.kind === 'keydown' && ev.code === 'Escape') this.services.scenes.go(this.back);
  }
}

export class OptionsScene extends InfoScene {
  constructor(services, params) {
    super(services, params);
    addOptionWidgets(this.ui, services.settings, { x: 190, y: 86, w: 260 });
    this._addBack(270, 262);
    this.ui.focus = this.ui.widgets[0];
  }

  draw(ctx) {
    const { gfx } = this.services;
    this.backdrop.draw(ctx);
    drawWindow(ctx, gfx, 176, 54, 288, 236, 'OPTIONEN');
    this.ui.draw(ctx, gfx);
    if (!this.services.storagePersistent) {
      gfx.font.draw(ctx, 'Hinweis: Einstellungen werden nur für diese Sitzung gespeichert.', 320, 300, { color: gfx.palette.amberDim, align: 'center' });
    }
  }
}

export class HelpScene extends InfoScene {
  constructor(services, params) {
    super(services, params);
    this._addBack(270, 334);
  }

  draw(ctx) {
    const { gfx } = this.services;
    this.backdrop.draw(ctx);
    const r = drawWindow(ctx, gfx, 50, 14, 540, 312, 'STEUERUNG');
    drawHelp(ctx, gfx, r);
    this.ui.draw(ctx, gfx);
  }
}

export const CREDITS_TEXT = Object.freeze([
  ['STELLAR DOMINION', 'title'],
  ['Die Eroberung der Randwelten', 'sub'],
  ['', ''],
  ['EIN ECHTZEIT-STRATEGIESPIEL', 'head'],
  ['inspiriert von Dune II und Command & Conquer', 'text'],
  ['', ''],
  ['SPIELDESIGN, PROGRAMMIERUNG, GRAFIK UND MUSIK', 'head'],
  ['Entwickelt mit Claude (Anthropic)', 'text'],
  ['Alle Grafiken, Klänge und Melodien werden', 'text'],
  ['zur Laufzeit prozedural erzeugt.', 'text'],
  ['', ''],
  ['TECHNIK', 'head'],
  ['HTML5 Canvas · Web Audio · esbuild', 'text'],
  ['Deterministische Simulation mit 60 Takten pro Sekunde', 'text'],
  ['', ''],
  ['DANK', 'head'],
  ['An alle Kommandanten, die je einen Sandwurm', 'text'],
  ['auf ein Erntefahrzeug zukommen sahen.', 'text'],
  ['', ''],
  ['Für die Allianz!', 'sub'],
]);

/** Draw a vertically scrolling credits block; returns its total height. */
export function drawCreditsBlock(ctx, gfx, lines, topY) {
  const c = gfx.palette;
  let y = topY;
  for (const [text, style] of lines) {
    if (style === 'title') { gfx.font.draw(ctx, text, 320, y, { color: c.amber, align: 'center', scale: 3, shadow: '#05070a' }); y += 34; continue; }
    if (style === 'sub') { gfx.font.draw(ctx, text, 320, y, { color: c.cyan, align: 'center', scale: 1, shadow: '#05070a' }); y += 16; continue; }
    if (style === 'head') { gfx.font.draw(ctx, text, 320, y, { color: c.amberDim, align: 'center' }); y += 14; continue; }
    if (text) gfx.font.draw(ctx, text, 320, y, { color: c.text, align: 'center' });
    y += 12;
  }
  return y - topY;
}

export class CreditsScene extends InfoScene {
  constructor(services, params) {
    super(services, params);
    this._addBack(8, 334);
    this.height = 400;
  }

  draw(ctx) {
    const { gfx } = this.services;
    this.backdrop.draw(ctx);
    const y = SCREEN_H - ((this.time * 22) % (this.height + 380));
    this.height = drawCreditsBlock(ctx, gfx, CREDITS_TEXT, y);
    this.ui.draw(ctx, gfx);
  }
}
