# Golden-Daten (eingefroren)

Diese Dateien stammen aus der **gelöschten JS-Version** von ROSTFALL (Stand: Commit vor der Umstellung auf Godot, siehe Git-History
von `rostfall/src` und `rostfall/tools/godot/export_golden.mjs`). Sie sind die Referenz dafür, dass der Godot-Port die Spiellogik
bitgleich übernimmt:

| Datei | Inhalt |
|---|---|
| `rng.json.gz`, `noise.json.gz`, `grid.json.gz`, `misc.json.gz` | Zufallszahlen, Rauschen, Pfadfindung/FOV, Rundungs- und Sortierfälle |
| `levels_*.json.gz` | alle Dungeon-Ebenen für feste Seeds (Kacheln, Props, Lichter, Akteure) |
| `loot.json.gz` | Beute-Würfe für feste Seeds |
| `playthrough_<klasse>.json.gz` | Befehlsskript mit Zustandsschnappschüssen nach jedem Schritt |
| `save_<klasse>.txt` | Export-Codes der JS-Version (müssen sich weiter importieren lassen) |
| `hero/*.png`, `hero_combos.json` | Heldenbilder (12 Ausrüstungskombinationen × 5 Posen) für den Bildvergleich |

**Niemals Werte ändern, damit ein Test grün wird.** Weicht der Port ab, ist der Port falsch – nicht die Referenz.
Wird die Spiellogik absichtlich geändert, dürfen die betroffenen Dateien nur zusammen mit einer Begründung im Commit neu erzeugt werden;
das ursprüngliche Werkzeug existiert nur noch in der Git-History.
