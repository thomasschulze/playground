# src/ – Herkunft

Die Dateien `dsp.js`, `buffers.js`, `drums.js`, `instruments.js`, `music-theory.js`, `music-tracks.js` und `sequencer.js`
stammen aus dem früheren JS-Spiel STELLAR DOMINION (Commit `be0efcb`, Pfad `stellar-dominion/src/audio/`).
Es sind reine ES-Module ohne DOM-Zugriff; sie bauen nur Web-Audio-Knoten.

**Einzige Abweichung vom Original** (`sequencer.js`):

- `TrackPlayer._preset(name)` liest zuerst `spec.presets[name]`, sonst die eingebaute Tabelle `PRESETS`.
- Schlagzeugmuster werden zuerst in `spec.drumPatterns` gesucht, sonst in `DRUM_PATTERNS`.

Dadurch kann der Editor eigene Instrumente und Muster im Track mitführen, ohne die eingefrorenen Tabellen zu ändern.
Ohne diese Felder verhält sich der Code wie das Original.

Neu für das Labor: `master.js` (Masterkette wie `engine.js`), `player.js` (Echtzeit-Player), `render.js` (Offline-Renderer),
`lab-utils.js` (WAV-Encoder, Zeitleiste, Validierung).
