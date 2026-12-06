# STELLAR DOMINION – Die Eroberung der Randwelten

Echtzeit-Strategiespiel im Stil von Dune 2 / Command & Conquer 1 mit Sci-Fi-Kampagne über 8 Planeten,
prozeduraler Pixelgrafik (640×360, 24-px-Tiles), synthetisiertem Sound und deutscher Oberfläche.

**Spielen:** `dist/index.html` im Browser öffnen (eine einzige, eigenständige Datei).

## Entwicklung
```bash
npm install
npm run build              # bündelt src/ zu dist/index.html (esbuild)
npm test                   # Simulation, Audio, UI-Logik (node --test)
node tools/e2e/play.mjs    # Browser-Durchlauf mit Playwright
node tools/sim-run.mjs all 20 normal   # Missionen headless KI gegen KI
```

## Aufbau
Schichten und Schnittstellen: siehe `src/data/CONTRACT.md`.
- `src/data` – Spieldaten (Einheiten, Gebäude, Waffen, Missionen, Protokoll)
- `src/sim` – deterministische Simulation ohne DOM (Wegfindung, Kampf, Ernte, KI)
- `src/gfx` – prozedurale Pixelgrafik (Terrain, Voxel-Sprites, Effekte, Planeten)
- `src/audio` – Web-Audio-Synthese (SFX, generative Musik, Ansager)
- `src/ui`, `src/app` – Szenen, HUD, Eingabe, Spielschleife
