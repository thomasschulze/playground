# STELLAR DOMINION – Godot-Port

Godot-4.5-Port des Browser-RTS (das JS-Original liegt nur noch in der Git-Historie, siehe `CLAUDE.md`). Siehe `CLAUDE.md` und `docs/GODOT_PORT_PLAN.md`.

## Windows-Build zum Herunterladen

Nach jedem Merge auf `main` baut GitHub Actions (`.github/workflows/godot-windows.yml`) die Windows-Version
und ersetzt den Release **„STELLAR DOMINION – Windows (neuester Stand von main)“** (Tag `stellar-dominion-latest`) durch eine ZIP mit
`stellar_dominion.exe`. Zusätzlich liegt die `.exe` 30 Tage als Artifact am jeweiligen Lauf. Manuell startbar über
„Actions → Windows-Build → Run workflow“. Die Datei ist nicht signiert (SmartScreen: „Trotzdem ausführen“).
