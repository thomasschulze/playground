# ROSTFALL

Rundenbasiertes Taktik-Roguelite im Pixel-Look (HTML5 Canvas, reines JavaScript ohne Framework).
Setting: Sci-Fi nach der KI-Machtübernahme – mit viel schwarzem Humor. Alle Texte sind Deutsch.

## Starten

```bash
npm install
npm run build      # erzeugt dist/index.html (eine einzige Datei)
```

`dist/index.html` im Browser öffnen. Steuerung: Maus oder WASD, 1–6 Fertigkeiten, F Interagieren, X Auto-Erkunden, Leertaste Warten, I/K/J Fenster, Esc Menü.

## Aufbau

- `src/core`, `src/data`, `src/game`, `src/world` – Spiellogik ohne DOM, Kommunikation über einen EventBus
- `src/render`, `src/audio`, `src/ui` – Darstellung, Klang und Oberfläche
- `src/main.js` – Kompositionswurzel
- `tools/` – Build, Smoke-Test, Bot und Screenshot-Helfer
