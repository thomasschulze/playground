import { Panels } from './panels.js';

/** Fassade für Fenster-Umschalter (Rucksack, Charakter, Aufgaben). */
export class UI {
  constructor(ctx) { this.c = ctx; this.panels = new Panels(ctx); }
  toggle(id) {
    if (id === 'menu') return this.c.modal.id === 'menu' ? this.c.modal.close() : this.c.screens.menu();
    if (this.c.game.mode !== 'play' && this.c.modal.id !== id) return;
    this.panels.open(id);
  }
}
