# Auftrag für den Umsetzungs-Agenten (zum Kopieren)

Den folgenden Text unverändert als erste Nachricht an eine neue Claude-Code-Session geben, mit Repo
`thomasschulze/playground`. Für jede Folgesession denselben Text verwenden. Der Agent liest den
Fortschritt in §9 von `rostfall/docs/GODOT_MIGRATION.md` und macht dort weiter.

---

```
Du portierst das Spiel ROSTFALL (rostfall/, HTML5-Canvas + JavaScript) nach Godot 4.5.1 / GDScript.

Lies zuerst vollständig:
1. rostfall/docs/GODOT_MIGRATION.md   – verbindlicher Plan (Entscheidungen, Zielstruktur, Phasen, Abnahmekriterien)
2. rostfall/CLAUDE.md                  – Spiel, Architektur, Fairness-Regeln, Konventionen
3. chronos7/CLAUDE.md und chronos7/tests/run_tests.gd, chronos7/tools/export_web.sh – Vorlage für Godot-Tooling (nur lesen!)

Arbeitsweise:
- Bestimme in §9 „Fortschritt“ die erste nicht abgeschlossene Phase und arbeite die Phasen der Reihe nach ab.
  Fang keine Phase an, solange die Abnahme der vorigen nicht erfüllt ist.
- Richte zuerst die Umgebung nach §8 ein (Godot 4.5.1 headless; Export-Templates erst in Phase 8).
- Die Spiellogik wird 1:1 portiert. Maßstab sind die Golden-Dumps aus tools/godot/export_golden.mjs.
  Beachte §5 (JS→GDScript-Fallstricke: imul/u32/i32, Int-Division, JS-Rundung, stabile Sortierung,
  RNG-Aufrufreihenfolge). Bricht ein Golden-Test, suchst du die Ursache im Port und passt nicht den Golden-Wert an.
- Die JS-Version (rostfall/src, tools/*.mjs, dist/) bleibt bis Phase 8 funktionsfähig, `npm test` muss bis dahin grün sein.
  JS-Dateien änderst du nur, wenn ein Brückenwerkzeug das zwingend braucht. In Phase 8 löschst du sie komplett,
  ebenso das alte JS-Artifact (siehe Plan, Phase 8).
- Alle sichtbaren Texte bleiben deutsch und werden wörtlich übernommen. Bezeichner im Code sind englisch (snake_case in GDScript).
- Fairness-Regeln nie aufweichen: angekündigte Angriffe und Gefahrenfelder sichtbar, Trefferchance im Tooltip.
- In domain/ gibt es keine Nodes, keine Szenen und kein Input. Die Logik kommuniziert nur über GameEvents-Signale.
- Für größere neue Strukturen (ab Phase 4/5, Darstellung und UI) das arxitect-Plugin nutzen
  (Skill arxitect:architect bzw. arxitect:architecture-review am Phasenende).
- Bei Darstellungsarbeit immer Screenshots machen (tools/shot.gd über xvfb-run) und sie mit der JS-Version vergleichen
  (node tools/shot.mjs). Lesbarkeit der Sprites auf allen Biomen prüfen.

Repo-Regeln:
- Nur in rostfall/ arbeiten. chronos7/ und stellar-dominion/ nicht anfassen.
- Auf dem dir zugewiesenen Arbeitszweig committen: kleine Commits, mindestens einer pro Phase. Vor dem Push
  `git fetch` und mergen, nie force-pushen. Keinen Pull Request anlegen, solange ich nicht darum bitte.
- Nach jeder abgeschlossenen Phase: §9 in GODOT_MIGRATION.md aktualisieren (Status, Testergebnis, Abweichungen,
  offene Probleme). Weichst du vom Plan ab, trag das mit Begründung im Plan nach.
- Ist der Kontext knapp oder die Session vorbei, committe und pushe einen sauberen Zwischenstand und notiere ihn in §9,
  damit die nächste Session dort weitermacht.

Zum Abschluss jeder Session berichtest du mir kurz: welche Phasen erledigt sind, welche Tests grün sind (mit Anzahl),
wo Screenshots liegen, was offen ist und was die nächste Session als Erstes tun soll.
```

---

## Hinweise für dich (Auftraggeber)

- **Session-Zuschnitt:** Realistisch sind 3 bis 5 Sessions: (1) Phasen 0–2, (2) Phasen 3–4, (3) Phase 5,
  (4) Phase 6, (5) Phasen 7–8. Der Prompt ist so geschrieben, dass jede Session selbst erkennt, wo sie
  weitermacht.
- **Schnellerer Start:** Soll eine Session nur einen Teil erledigen, hängst du eine Zeile an, z. B.
  „Bearbeite in dieser Session nur Phase 0 bis 2.“
- **Festgelegt:** Die JS-Version wird in Phase 8 vollständig gelöscht, `rostfall/godot/` wird danach
  zur Projektwurzel `rostfall/`, und das alte JS-Artifact wird gelöscht. Den Lösch-Dialog für das
  Artifact bestätigst du in der jeweiligen Session.
- **Noch änderbar** (in §2 des Plans): die Mischung aus gebackener und portierter Grafik.
