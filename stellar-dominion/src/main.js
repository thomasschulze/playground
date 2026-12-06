// Browser entry point: wires the application to the page's canvas.
import { App } from './app/App.js';

const canvas = document.getElementById('screen');
const boot = document.getElementById('boot');
try {
  const app = new App(canvas, window);
  app.start();
  if (boot) boot.remove();
} catch (err) {
  if (boot) boot.textContent = 'Fehler beim Start: ' + (err && err.message ? err.message : err);
  throw err;
}
