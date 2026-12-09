# CLAUDE.md

E39 Dash: Android-Dashboard (Kotlin, Jetpack Compose) für BMW E39 / M54 / Siemens MS43 über DS2.
Architektur und Kanäle: [README.md](README.md). Gesamtplan: [PLAN.md](PLAN.md). Den Fehlerspeicher übernimmt
die App Deep OBD; diese App ist nur das Dashboard.

## Regeln

- `domain`, `diagnostics` und `session` bleiben reines Kotlin (kein `android.*`/`androidx.*`). `feature` und
  `core` importieren nur `core` und `domain`. `ProjectRulesTest` prüft beides.
- Byte-Positionen und Umrechnungen der MS43 stehen nur in `diagnostics/ms43/Ms43Channels.kt`, jeweils mit
  Prüfstand. Nichts als gegengeprüft markieren, was nicht SGBD **und** echte Aufzeichnung **und** unabhängiges
  Werkzeug bestätigen.
- Alle Anfragen an das Auto laufen über `Ds2Client` (eine Anfrage zur Zeit). Blockierende I/O nur auf dem
  I/O-Dispatcher.
- Abhängigkeiten werden in `AppContainer` von Hand verdrahtet. Composables bekommen Werte und Callbacks, nie den
  Container.
- Design nach Linear-DESIGN.md: nur Tokens aus `core/ui` (keine Hex-Werte in Feature-Code), dunkel, Lavendel nur
  für Hauptaktion, Fokus und Auswahl; Warn- und Alarmfarbe nur für Schwellwerte.
- Texte auf Deutsch in `res/values/strings.xml`. Keine Internet-Berechtigung.
- Composable-Parameterreihenfolge: Pflichtparameter, `modifier`, optionale Parameter, Content-Lambda.
- Tests schlank halten: reine JUnit-Tests für Protokoll- und Regel-Logik, keine UI-Tests.

## Prüfen

`./scripts/check.sh` (Spotless, Unit-Tests, Lint, Debug-APK). Lint- und Kotlin-Warnungen sind Fehler.
Das Skript schaltet gegen HTTP 429 von Maven Central den Google-Mirror vor
(`gradle/maven-central-mirror.init.gradle.kts`); für andere Tasks `./gradlew -I <datei> …`.
