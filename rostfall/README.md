# ROSTFALL

Rundenbasiertes Taktik-Roguelite im Pixel-Look, gebaut mit **Godot 4.5** (GDScript, GL Compatibility).
Setting: Sci-Fi nach der KI-Machtübernahme – mit viel schwarzem Humor. Alle Texte sind Deutsch.

## Starten

```bash
godot --path .                      # Spiel starten (Godot 4.5.1)
godot --headless --path . -s tests/run_tests.gd   # alle Tests
```

Steuerung: Maus oder WASD, 1–6 Fertigkeiten, F Interagieren, X Auto-Erkunden, Leertaste Warten, I/K/J Fenster, Esc Menü.

## Exportieren

Export-Templates für 4.5.1 müssen installiert sein (`~/.local/share/godot/export_templates/4.5.1.stable`).

```bash
godot --headless --path . --export-release Linux build/linux/rostfall.x86_64
godot --headless --path . --export-release Windows build/windows/rostfall.exe
tools/export_web.sh                 # Web-Build für Artifact-Hosting → build/web_artifact/
```

Details und Architektur: [`CLAUDE.md`](CLAUDE.md). Die Geschichte der Umstellung von JavaScript auf Godot steht in
[`docs/GODOT_MIGRATION.md`](docs/GODOT_MIGRATION.md).
