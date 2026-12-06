// In-game pause menu overlay with sub pages: options, objectives, controls and a
// confirmation for restarting / abandoning the mission.

import { Button, WidgetGroup } from '../widgets/widgets.js';
import { addOptionWidgets } from '../common/OptionsPanel.js';
import { drawHelp } from '../common/helpContent.js';
import { dimScreen, drawWindow } from '../common/frames.js';

export class PauseMenu {
  /**
   * @param {{gfx:object, audio:object, settings:object,
   *          actions:{resume:Function, restart:Function, abandon:Function}, mission:() => object}} deps
   */
  constructor({ gfx, audio, settings, actions, mission }) {
    Object.assign(this, { gfx, audio, settings, actions, mission });
    this.open = false;
    this.page = 'main';
    this.confirmAction = null;
    this.feedback = { hover: () => audio.uiHover(), click: () => audio.uiClick() };
    this.pages = {
      main: this._mainPage(),
      options: this._optionsPage(),
      objectives: this._backOnly(),
      help: this._backOnly(),
      confirm: this._confirmPage(),
    };
  }

  show() { this.open = true; this.page = 'main'; this.audio.uiConfirm(); }
  hide() { this.open = false; }

  _mainPage() {
    const g = new WidgetGroup(this.feedback);
    const items = [
      ['Fortsetzen', () => this.actions.resume()],
      ['Missionsziele', () => { this.page = 'objectives'; }],
      ['Optionen', () => { this.page = 'options'; }],
      ['Steuerung', () => { this.page = 'help'; }],
      ['Mission neu starten', () => this._confirm('restart')],
      ['Aufgeben', () => this._confirm('abandon')],
    ];
    items.forEach(([label, onClick], i) => g.add(new Button({ x: 250, y: 118 + i * 22, w: 140, h: 18, label, onClick })));
    g.focus = g.widgets[0];
    return g;
  }

  _optionsPage() {
    const g = new WidgetGroup(this.feedback);
    addOptionWidgets(g, this.settings, { x: 190, y: 96, w: 260 });
    g.add(new Button({ x: 270, y: 268, w: 100, h: 18, label: 'Zurück', onClick: () => { this.page = 'main'; } }));
    return g;
  }

  _backOnly() {
    const g = new WidgetGroup(this.feedback);
    g.add(new Button({ x: 270, y: 300, w: 100, h: 18, label: 'Zurück', onClick: () => { this.page = 'main'; } }));
    g.focus = g.widgets[0];
    return g;
  }

  _confirmPage() {
    const g = new WidgetGroup(this.feedback);
    g.add(new Button({ x: 236, y: 196, w: 80, h: 18, label: 'Ja', onClick: () => this.actions[this.confirmAction]() }));
    g.add(new Button({ x: 324, y: 196, w: 80, h: 18, label: 'Nein', onClick: () => { this.page = 'main'; } }));
    return g;
  }

  _confirm(action) {
    this.confirmAction = action;
    this.page = 'confirm';
  }

  update(dt) {
    this.pages[this.page].update(dt);
  }

  handle(ev) {
    if (ev.kind === 'keydown' && ev.code === 'Escape') {
      if (this.page === 'main') this.actions.resume();
      else this.page = 'main';
      return true;
    }
    this.pages[this.page].handle(ev);
    return true;
  }

  draw(ctx) {
    const { gfx } = this;
    const c = gfx.palette;
    dimScreen(ctx, 0.6);
    switch (this.page) {
      case 'main':
        drawWindow(ctx, gfx, 230, 84, 180, 168, 'SPIEL PAUSIERT');
        break;
      case 'options':
        drawWindow(ctx, gfx, 176, 64, 288, 230, 'OPTIONEN');
        break;
      case 'objectives': {
        const r = drawWindow(ctx, gfx, 120, 60, 400, 264, 'MISSIONSZIELE');
        const m = this.mission();
        gfx.font.draw(ctx, m.title.toUpperCase(), r.x, r.y, { color: c.amber });
        let y = r.y + 18;
        for (const o of m.objectives) {
          ctx.fillStyle = o.done ? c.green : c.amberDim;
          ctx.fillRect(r.x, y + 1, 6, 6);
          if (o.done) { ctx.fillStyle = '#05070a'; ctx.fillRect(r.x + 1, y + 3, 4, 2); }
          y += 11 * gfx.font.drawWrapped(ctx, o.text, r.x + 12, y, r.w - 12, { color: o.done ? c.green : c.text }) + 4;
        }
        break;
      }
      case 'help': {
        const r = drawWindow(ctx, gfx, 60, 30, 520, 296, 'STEUERUNG');
        drawHelp(ctx, gfx, r);
        break;
      }
      case 'confirm': {
        const r = drawWindow(ctx, gfx, 200, 140, 240, 84, this.confirmAction === 'restart' ? 'NEU STARTEN' : 'AUFGEBEN');
        gfx.font.draw(ctx, 'Sind Sie sicher, Kommandant?', 320, r.y + 4, { color: c.text, align: 'center' });
        break;
      }
      default:
        break;
    }
    this.pages[this.page].draw(ctx, gfx);
  }
}
