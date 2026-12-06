import { Game } from './game/game.js';
import { Services } from './game/services.js';
import { Renderer } from './render/renderer.js';
import { AudioEngine } from './audio/audio.js';
import { Tooltip, Modal, $ } from './ui/dom.js';
import { Hud } from './ui/hud.js';
import { UI } from './ui/ui.js';
import { Dialogs } from './ui/dialogs.js';
import { Screens } from './ui/screens.js';
import { Input } from './ui/input.js';
import { Store } from './ui/store.js';

/** Kompositionswurzel: erzeugt alle Teile und verdrahtet sie über den Event-Bus. */
function boot() {
  const game = new Game();
  const ctx = { game, services: new Services(game), audio: new AudioEngine(), store: new Store(game) };
  ctx.renderer = new Renderer($('#view'), game);
  ctx.tip = new Tooltip($('#tooltip'));
  ctx.modal = new Modal($('#modal'));
  ctx.applyOptions = (o) => { ctx.audio.setVolumes(o.sfx ?? 0.6, o.music ?? 0.35); ctx.audio.setMuted(!!o.mute); ctx.renderer.reduced = !!o.reduced; };
  ctx.hud = new Hud(ctx);
  ctx.ui = new UI(ctx);
  ctx.dialogs = new Dialogs(ctx);
  ctx.screens = new Screens(ctx);
  ctx.input = new Input(ctx);
  ctx.applyOptions(ctx.store.options());
  wireAudio(ctx);
  wireSaving(ctx);

  // Hintergrund für den Titel: eine Demo-Partie im Lager
  game.newGame({ classId: 'brecher', name: 'Demo', seed: 777 });
  ctx.screens.title();

  window.addEventListener('resize', () => ctx.renderer.resize());
  let last = performance.now();
  const frame = (now) => {
    const dt = Math.min(0.05, (now - last) / 1000); last = now;
    try { ctx.input.update(dt); ctx.renderer.update(dt); ctx.renderer.draw(); } catch (e) { console.error(e); }
    requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);
  window.__game = ctx; // Debug-Zugriff
  window.__done = true;
}

function wireAudio({ game, audio, renderer }) {
  const b = game.bus, p = () => game.player;
  b.on('sfx', (n) => audio.play(n));
  b.on('hit', (e) => { if (e.dot) return; if (e.target === p()) audio.play('hurt'); else audio.play(e.crit ? 'crit' : 'hit'); });
  b.on('miss', () => audio.play('miss'));
  b.on('attack', (e) => { if (e.projectile === 'zap' || e.element === 'elektro') audio.play('zap'); else if (e.kind === 'ranged') audio.play('shot'); else if (e.kind === 'throw') audio.play('click'); });
  b.on('death', (e) => audio.play(e.actor.robot ? 'robotdeath' : 'death'));
  b.on('move', (e) => { if (e.actor === p() && !e.fast) audio.play('step'); });
  b.on('levelup', () => audio.play('levelup'));
  b.on('alert', () => audio.play('alert'));
  b.on('skillused', () => audio.play('skill'));
  b.on('fx', (e) => { if (e.name === 'blast') audio.play('blast'); if (e.name === 'lightning') audio.play('thunder'); });
  b.on('chestopen', () => audio.play('pickup'));
  b.on('levelchanged', ({ level }) => audio.startMusic(level.biome));
  b.on('victory', () => audio.play('victory'));
}

function wireSaving({ game, store }) {
  const save = () => { if (game.mode === 'play') store.save(); };
  game.bus.on('save', save);
  game.bus.on('autosave', save);
  window.addEventListener('beforeunload', save);
}

boot();
