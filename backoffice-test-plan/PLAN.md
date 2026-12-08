# Handover-Plan: Test- und Spezifikationsstrategie für das Backoffice-Frontend

> **Für den ausführenden Agent.** Dieses Dokument ist dein Auftrag. Lies es ganz, bevor du etwas änderst.
> Phase 0 ist **read-only**. Erst nach dem Audit-Report und der Freigabe der Entscheidungspunkte (Abschnitt 4) wird Code geändert.

---

## 0. Auftrag in drei Sätzen

1. Prüfe das Backoffice-Repo gegen das Zielbild in diesem Dokument und schreib das Ergebnis als Audit-Report (Ablageort nach Doku-Konvention des Repos, Default `docs/testing/audit.md`).
2. Prüfe dabei auch die **Annahmen dieses Plans**. Wo das Repo ihnen widerspricht, gilt das Repo, und du dokumentierst die Abweichung.
3. Setze danach Phase für Phase um, mit **Storybook für die Component Library als erstem Umsetzungsschritt**. Jede Phase ist ein eigener, kleiner PR (oder eine Serie davon) mit grüner CI.

> **Ausgangslage:** Das Repo ist modern und gepflegt (Vue 3, TypeScript, ESLint, Prettier, alles aktuell, **kein Pinia**). Es ist vollständig für Agents dokumentiert, hat Hooks und Scripts, und die Doku wird im Workflow automatisch mitgepflegt. Dieser Plan bringt deshalb **keine eigene Doku- oder Workflow-Struktur** mit. Alles, was er erzeugt (Regeln, Reports, Specs, Vorlagen), wird in die vorhandenen Mechanismen eingehängt.

### Arbeitsregeln

- **Erst lesen, dann ändern.** Die vorhandene Agent-Doku (AGENTS.md/CLAUDE.md, ggf. verteilte Doku, Skills/Commands, ADRs) hat Vorrang vor diesem Plan, wenn sie etwas ausdrücklich anders festlegt. Konflikte meldest du, statt sie still aufzulösen.
- **Vorhandene Mechanismen nutzen statt parallele bauen.** Dateipfade in diesem Plan (`docs/testing/…`, `test/…`, „AGENTS.md“) sind Platzhalter. Es gelten die Konventionen des Repos. Neue Prüfungen laufen über die vorhandenen Scripts und Hooks, Doku-Änderungen über den vorhandenen Doku-Workflow.
- **Keine Tests löschen ohne Ersatz**, der dasselbe Verhalten mindestens gleich gut absichert (belegt durch Mutation Testing oder eine kurze Begründung im PR).
- **Keine Produktionslogik ändern**, um Tests leichter zu machen, außer es ist ein eigener, klar beschriebener PR (z. B. fehlende `aria-label`s, Testbarkeit über Rollen statt Klassen).
- **Ratchet statt Big Bang:** Neue Gates (a11y, Visual, Mutation Score) starten als Warnung/Baseline und werden erst scharf, wenn der Bestand sauber ist.
- **Keine kostenpflichtigen Dienste** (z. B. Chromatic) und keine neuen externen Abhängigkeiten außerhalb der unten genannten ohne Freigabe.
- **Determinismus ist Pflicht:** Kein Test darf von Uhrzeit, Zeitzone, Locale, Zufall oder Netzwerk abhängen.
- **Stopp und frage**, wenn: die Component Library in einem anderen Repo liegt, Provider-Verifikation für Pact fehlt, oder eine Phase mehr als ~1 Tag Arbeit bedeuten würde, ohne dass ein Zwischenergebnis mergebar ist.

---

## 1. Kontext und Zielbild

### Bekannt (laut Team)

| Bereich | Stand |
|---|---|
| Stack | Vue 3, Vue Router, Vite, TypeScript, ESLint, Prettier, alles aktuell |
| State | **kein Pinia**; geteilter Zustand vermutlich über Composables / provide-inject (im Audit klären) |
| Agent-Setup | vollständige Agent-Doku, Hooks, Scripts, Doku wird im Workflow automatisch aktualisiert |
| Component Library | eigene, im oder neben dem Repo |
| Doku | gut, viele Infos im Repo |
| API | GraphQL mit urql (`@urql/vue`) und GraphQL Code Generator (im Audit bestätigen) |
| Contract Tests | Pact (Consumer-Seite); heute werden daraus Mock-Daten für Unit Tests generiert → wird getrennt, siehe `PACT-TESTDATA.md` |
| Unit Tests | vorhanden, aber uneinheitlich, müssen glattgezogen werden |
| Storybook | noch nicht vorhanden, soll kommen |
| Design | Figma vorhanden, aber unzuverlässig |
| Verhaltens-/Flow-Tests | fehlen |
| Visual Regression, a11y | fehlen bzw. unbekannt |

### Zielbild

Spezifikation in Schichten, alles maschinell prüfbar. Code an den Modulgrenzen soll sich aus Spezifikation + Tests + Contracts + Library neu erzeugen lassen.

| Schicht | Artefakt im Repo | Werkzeug |
|---|---|---|
| Absicht | Feature-Specs, ADRs, Agent-Doku | Markdown, im vorhandenen Doku-Workflow |
| Schnittstellen (API) | GraphQL-Schema, Codegen-Typen, Pact-Verträge | Codegen, Schema-Validierung, Pact |
| Testdaten / Szenarien | Builder aus dem Schema, Szenario-Katalog → Pact **und** MSW | `graphql-codegen-typescript-mock-data`, MSW |
| UI-Bausteine: Zustände | Stories pro Komponente und Zustand | Storybook (`@storybook/vue3-vite`) |
| UI-Bausteine: Verhalten | Play Functions in Stories | `storybook/test`, `@storybook/addon-vitest` |
| UI-Bausteine: Aussehen | Screenshots der Stories | Vitest Browser Mode `toMatchScreenshot` oder Playwright, alternativ Chromatic |
| Barrierefreiheit | axe auf jeder Story | `@storybook/addon-a11y` |
| Feature-Verhalten | Komponenten-/Seitentests auf Nutzerebene | Vitest + `@testing-library/vue` + `user-event` |
| User Flows | E2E gegen gebaute App mit MSW | Playwright |
| Teststärke | Mutation Score pro Ordner | Stryker (`@stryker-mutator/vitest-runner`) |

**Design-Wahrheit:** Die Component Library mit ihren Stories, nicht Figma. Figma liefert bei neuen Features nur Layout und Absicht.

---

## 2. Bewertung der Ausgangsempfehlungen

Die Empfehlungen aus der Vorab-Diskussion sind im Kern valide. Einige brauchen Einschränkungen, die der Agent beachten muss:

| Empfehlung | Bewertung | Einschränkung / Korrektur |
|---|---|---|
| Pact als einzige Quelle für API-Mocks | 🔄 **ersetzt** | Pact-Dateien sind keine Datenquelle mehr. Testdaten kommen aus Codegen-Buildern, Zustände aus einem Szenario-Katalog, aus dem Pact-Interaktionen und MSW-Handler entstehen. Details: `PACT-TESTDATA.md`. Bedingung bleibt: Provider-Verifikation muss laufen. |
| Pact-Beispieldaten auch für Storybook und Seiten-Tests | 🔄 **ersetzt** | siehe oben; Variation über `listOf`/Builder, Darstellungsvarianten nur in MSW |
| Library-Komponenten mit Pact/MSW testen | ❌ meist unnötig | Library-Komponenten bekommen Daten über Props, nicht über HTTP. MSW gehört in Stories und Tests von **Feature-Komponenten und Seiten**. |
| Provider States = Test-Szenarien | ✅ valide | Setzt konsistente, sprechende Provider-State-Namen voraus. Im Audit Namenskonvention prüfen, ggf. als eigener Schritt vereinheitlichen (betrifft auch Provider-Seite → abstimmen). |
| Pact → MSW per Mapping der Pact-Dateien | 🔄 **ersetzt** | MSW-Handler entstehen aus dem Szenario-Katalog, nicht aus Pact-JSON (`PACT-TESTDATA.md` 5.5). |
| `shallowMount`, `wrapper.vm`, DOM-Snapshots raus | ✅ valide | |
| Generell `render()` aus Testing Library statt VTU `mount` | ⚠️ nuanciert | Testing Library ist der Standard für Feature-/Seitentests. Für **Library-Komponenten** sind `emitted()`-Events Teil der öffentlichen API und dürfen geprüft werden (Testing Library gibt `emitted()` ebenfalls zurück). Regel ist „nur öffentliche Schnittstelle“, nicht „nur ein bestimmtes Tool“. |
| Kein `vi.mock` auf eigene Module | ✅ valide, mit Ausnahmen | Erlaubt bleiben: schwere Fremdkomponenten (Charts, Rich-Text-Editor, Karten), Browser-APIs ohne jsdom-Support, Zeit (`vi.useFakeTimers`). Jede Ausnahme wird in der Agent-Doku gelistet. |
| Echte Stores statt Mocks | ✅ valide, aber angepasst (kein Pinia) | Geteilter Zustand in Composables wird nicht gemockt. **Neues Risiko:** Modul-globale `ref`s/`reactive`s in Composables (Singleton-Muster) überleben zwischen Tests und machen sie reihenfolgeabhängig. Im Audit suchen; Lösung: Zustand über provide/inject oder eine Factory beziehen, sonst ein expliziter Reset-Hook im Test-Setup. Wird Server-State über eine Query-Bibliothek (z. B. TanStack Vue Query) gehalten: pro Test einen frischen Client, Retries aus. |
| Komplette App mit echtem Router in jedem Test rendern | ⚠️ zu schwer als Default | Für **Seiten- und Flow-Tests** ja. Für einzelne Feature-Komponenten reicht ein Test-Helper `renderWithApp()` (Router mit Memory-History, i18n, provide/inject-Kontext, MSW), der die Komponente direkt rendert. |
| Storybook mit Vitest-Addon in CI | ✅ valide | Voraussetzungen erfüllt (Vue 3, aktuelles Vitest). Braucht Vitest Browser Mode mit Playwright. Läuft im Browser, nicht in jsdom → CI-Image muss Chromium haben. |
| Visual Regression mit Chromatic | ⚠️ Kosten / Datenschutz | Kostenpflichtig und lädt Screenshots extern hoch. Für ein Backoffice mit ggf. sensiblen Beispieldaten zuerst die lokale Variante (Vitest `toMatchScreenshot` oder Playwright) prüfen. Entscheidung durch Menschen. |
| Stryker | ✅ valide | Langsam. Ordnerweise, `--incremental`, nightly oder manuell, nicht bei jedem PR über das ganze Repo. Stryker kann `.vue`-SFCs mutieren. |
| Playwright gegen `vite preview` mit MSW | ✅ valide | MSW im Browser nur in einem Test-Build aktivieren (Build-Flag/Mode), nie im Produktions-Bundle. Alternative: `page.route()`, wenn MSW im Browser Probleme macht. |
| Figma degradieren | ✅ valide | |

**Ergänzungen, die vorher fehlten und für ein Backoffice wichtig sind:**

- **Berechtigungen/Rollen:** Backoffices sind rollenlastig. Jede Seite braucht Szenarien pro relevanter Rolle („darf sehen“, „darf bearbeiten“, „kein Zugriff“), auch Route Guards.
- **Tabellen und Formulare** sind die Hauptmuster: Sortieren, Filtern, Pagination, Bulk-Aktionen, Validierung, Dirty-State-Warnung, Server-Validierungsfehler (422). Dafür gemeinsame Test-Muster definieren statt sie pro Feature neu zu erfinden.
- **i18n, Zeitzone, Zahlen-/Datumsformat:** Tests mit fester Locale und `TZ=UTC` (oder der fachlich relevanten Zone) laufen lassen.
- **Determinismus:** feste Faker-Seeds, `vi.setSystemTime`, keine Animationen in Screenshots.

---

## 3. Phase 0 – Audit (read-only)

**Ergebnis:** Audit-Report nach Vorlage in Anhang D, abgelegt nach Repo-Konvention. Kein anderer Code wird geändert.

Da Stack und Tooling aktuell sind, liegt der Schwerpunkt des Audits auf **C (Pact), D (Unit Tests), E (Zustand/Architektur) und F (Agent-Setup)**. A wird nur kurz festgehalten.

### A. Grundlagen und Werkzeuge

- [ ] Versionen kurz notieren (Vue, Vite, Vitest, TypeScript, ESLint Flat Config). Ist Vitest Browser Mode schon im Einsatz?
- [ ] Paketmanager, Monorepo (pnpm/npm workspaces, Nx, Turbo)?
- [ ] Node-Version (`.nvmrc`, `engines`), CI-System und -Image (Chromium verfügbar?).
- [ ] UI-Fremdbibliotheken (Vuetify, PrimeVue, Element Plus, Quasar, Headless UI …) und wie sie mit der eigenen Library zusammenspielen.
- [ ] i18n (`vue-i18n`?), HTTP-Client (axios/fetch/ofetch, zentrale Instanz?), Auth-Mechanismus, Server-State-Bibliothek (z. B. TanStack Vue Query)?

### B. Component Library

- [ ] **Wo liegt sie?** Ordner im Repo, Workspace-Paket oder **separates Repo**? Separates Repo → Storybook gehört dorthin → **Stopp und melden**.
- [ ] Anzahl Komponenten, Struktur (ein Ordner pro Komponente?), Benennung, Exporte.
- [ ] Design Tokens: vorhanden? Format (CSS Custom Properties, SCSS, TS, Style Dictionary)? Werden sie konsequent genutzt? Stichprobe: hart codierte Farben/Abstände in Feature-Code (`grep` nach Hex-Werten, `px`).
- [ ] Gibt es eine Doku-Seite/Playground für die Library?
- [ ] Barrierefreiheit: nutzen Komponenten native Elemente/Rollen, Labels, Fokus-Management?

### C. Pact und Mock-Generierung

Zusätzlich die GraphQL-, Codegen- und Pact-Punkte aus `PACT-TESTDATA.md` Abschnitt 4 prüfen.

- [ ] Pact-Version (Spec V2/V3/V4), Ort der Pact-Dateien, Erzeugung (welche Tests?).
- [ ] **Provider-Verifikation:** Pact Broker/PactFlow? `can-i-deploy` in der Pipeline? Werden Pacts auf Provider-Seite verifiziert? Wenn nein: **als Risiko Nr. 1 melden**.
- [ ] Provider States: Liste aller Namen, Konsistenz, Parameter. Gibt es Zustände für leer, Fehler (4xx/5xx), keine Berechtigung, Validierungsfehler?
- [ ] Wie funktioniert die heutige Mock-Generierung (Skript, Output-Format, wo genutzt)? Wird sie bei Pact-Änderung automatisch neu erzeugt? Ist der Output eingecheckt?
- [ ] Gibt es zusätzlich eine OpenAPI-Spec des Backends oder generierte API-Typen?
- [ ] Abdeckung: Welche Endpunkte, die das FE nutzt, haben **keine** Pact-Interaktion? (HTTP-Aufrufe im Code gegen Pact-Interaktionen abgleichen.)

### D. Unit Tests – Bestandsaufnahme

Zahlen erheben (grob reicht, per `grep`):

- [ ] Anzahl Testdateien, Laufzeit, Coverage (falls konfiguriert).
- [ ] Vorkommen von: `shallowMount`, `wrapper.vm`, `toMatchSnapshot`/`toMatchInlineSnapshot` auf DOM, `vi.mock(` auf eigene Pfade (`@/…`), `stubs:`, Selektoren über `.class`/`data-v-`, `setTimeout`/echte Zeit, `Math.random`.
- [ ] Wie werden Router, Store, i18n in Tests bereitgestellt? Gibt es Test-Helper (`test/utils`)?
- [ ] Klassifiziere Testdateien in drei Gruppen (Stichprobe + Heuristik, Liste im Report):
  1. **Reine Logik** (Formatter, Validatoren, Mapper, Composables ohne DOM) → behalten
  2. **Komponenten-Tests über öffentliche Schnittstelle** → behalten, ggf. modernisieren
  3. **Implementierungsgekoppelte Tests** → Kandidaten für Umbau
- [ ] Flaky Tests (CI-Historie, `retry`-Konfiguration, `.skip`/`.only`).

### E. Feature-Struktur und Architektur

- [ ] Ordnerstruktur (`src/features/*`, `src/views/*`, `src/modules/*`?). Gibt es klare Feature-Grenzen?
- [ ] Router: Routen zentral? Lazy Loading? Guards für Auth/Rollen? Wo sind Rollen definiert?
- [ ] Wiederkehrende Muster: Tabellen-/Listen-Seiten, Detail-/Edit-Formulare, Dialoge. Gibt es dafür gemeinsame Composables/Komponenten?
- [ ] Seiteneffekte: Wo passieren API-Aufrufe (Komponente, Composable, Service-Schicht)? Reine Logik von I/O getrennt?
- [ ] **Geteilter Zustand ohne Pinia:** Welche Muster gibt es (Composable mit modul-globalem State, provide/inject, Query-Cache)? Liste aller Composables mit modul-globalem `ref`/`reactive`/`shallowRef` → Risiko für Test-Isolation und für Storybook (Zustand leckt zwischen Stories).
- [ ] Kandidaten für die spätere Regenerations-Übung: 2–3 einfache Seiten mit wenig eigener Logik, die fast nur Library-Komponenten nutzen.

### F. Doku und Agent-Kontext

Ziel ist nicht, ob Doku existiert (sie existiert), sondern **wo sich dieser Plan einhängt**:

- [ ] Struktur der Agent-Doku: zentrale AGENTS.md/CLAUDE.md, verteilte Dateien pro Ordner, Skills/Commands/Subagents? Wo stehen heute Testregeln, und was sagen sie? Widersprüche zu Anhang A auflisten.
- [ ] **Hooks:** Welche gibt es (Agent-Hooks wie PostToolUse/Stop, Git-Hooks via husky/lefthook/simple-git-hooks)? Was prüfen oder starten sie (Lint, Typecheck, betroffene Tests, Doku-Update)? Laufzeitbudget?
- [ ] **Scripts:** Welche `package.json`-Scripts und Tools in `scripts/` gibt es (z. B. Pact-Generierung, Doku-Generierung, Checks)? Namenskonvention?
- [ ] **Doku-Workflow:** Wie wird Doku automatisch aktualisiert (Hook, CI-Job, Agent-Schritt)? Welche Dateien sind generiert, welche handgepflegt? Wo würden Feature-Specs, Audit-Report und Regenerations-Log hingehören?
- [ ] ADRs und Feature-Specs: Format und Ort, falls vorhanden. Referenz-Feature dokumentiert?

### G. CI und Qualitäts-Gates

- [ ] Welche Jobs laufen bei PRs (Lint, Typecheck, Unit, Pact, Build)? Laufzeiten?
- [ ] Lint-Regeln für Tests in der Flat Config (`eslint-plugin-testing-library`, `@vitest/eslint-plugin`)? Lassen sich Komponenten- und Logik-Tests per Glob unterscheiden (Ordner-/Namenskonvention)?
- [ ] Gibt es Budgets (Bundle-Size, Lighthouse)?

### H. Barrierefreiheit und Visuelles

- [ ] Irgendeine automatisierte a11y-Prüfung? `eslint-plugin-vuejs-accessibility`?
- [ ] Gibt es heute Screenshot-Tests?

### Audit-Abschluss

- Status-Tabelle (✅ / ⚠️ / ❌) je Schicht aus Abschnitt 1
- Liste der **Abweichungen von den Annahmen dieses Plans**
- Top-5-Risiken
- Konkreter Vorschlag für die Reihenfolge der Phasen 1–7 (falls vom Plan abweichend, mit Begründung)
- Antworten-Vorschläge für die Entscheidungspunkte (Abschnitt 4)

---

## 4. Entscheidungspunkte für den Menschen (nach dem Audit)

Der Agent schlägt jeweils eine Option mit Begründung vor, entscheidet aber nicht selbst:

1. **Ort von Storybook:** im App-Repo oder im Library-Paket/Repo?
2. **Visual Regression:** lokal (Vitest Browser Mode / Playwright, Baselines im Repo) oder Chromatic (Kosten, externe Speicherung)?
3. **Provider-State-Namen vereinheitlichen?** (betrifft das Backend-Team)
4. **Mock-Generator:** bestehenden erweitern (Standard) oder neu aufsetzen?
5. **Rollen-Matrix:** Welche Rollen sind fachlich relevant für Tests?
6. **Gates:** Ab wann sind a11y-Fehler und Visual Diffs blockierend? Ziel-Mutation-Score?
7. **Regenerations-Kandidaten:** Welche 2–3 Seiten?

---

## 5. Phase 1 – Fundament

Ziel: Gemeinsame Regeln und Werkzeuge, auf denen alle weiteren Phasen aufbauen. Klein halten, schnell mergen.

### 1.1 Testregeln in die vorhandene Agent-Doku

- Inhalt aus **Anhang A** dort einpflegen, wo die Agent-Doku Testregeln erwartet (zentral oder verteilt, z. B. eine Datei im Test-Ordner). An bestehende Formulierungen anpassen, nicht duplizieren. Den vorhandenen Doku-Workflow nutzen.
- **Regeln maschinell prüfen, wo es sinnvoll ist, getrennt nach Testart.** Lint kann nur Syntax-Muster prüfen. Ob ein Test Verhalten oder Implementierung prüft, zeigen erst Stryker und Review. Lint ist also nur eine Leitplanke gegen die häufigsten Anti-Patterns. In der vorhandenen Flat Config drei Blöcke, zunächst als `warn`:

  | Block | Gilt für | Regeln | Warum |
  |---|---|---|---|
  | Test-Hygiene | **alle** Testdateien | `@vitest/eslint-plugin` (u. a. `no-focused-tests`, `no-disabled-tests`, `expect-expect`, `valid-expect`, `no-conditional-expect`, `no-identical-title`) | betrifft jede Art von Test, auch reine Logik |
  | Komponenten-/Seitentests | nur Tests, die rendern | `eslint-plugin-testing-library` (Vue-Konfiguration); Verbot von `shallowMount`, `wrapper.vm`, DOM-Snapshots, `vi.mock('@/…')` per `no-restricted-imports`/`no-restricted-syntax` | genau hier entsteht die Kopplung an die Implementierung |
  | Logik-Unit-Tests | Tests reiner Logik | nur Test-Hygiene; `vi.mock('@/…')` als `warn`, Abschalten erlaubt mit Begründung im `eslint-disable`-Kommentar | Mocks eigener Module sind hier manchmal legitim. Häufen sie sich, ist das ein Hinweis, dass die Logik nicht rein ist (Seiteneffekte nicht am Rand), also eher ein Refactoring-Thema als ein Test-Thema |

  Voraussetzung ist, dass sich die Testarten per Glob trennen lassen. Im Audit klären, ob es dafür eine Konvention gibt (Ordner, Dateiname, z. B. PascalCase-Testdatei = Komponente). Wenn nicht: eine einführen und in der Agent-Doku festhalten, statt die Regeln pauschal auf alle Tests zu legen.

### 1.2 Wiederholbare Agent-Workflows

Weil mehrere Agents parallel arbeiten, werden die wiederkehrenden Aufgaben als Workflows im **vorhandenen Format** des Repos (Skill, Command, Prompt-Datei, Subagent, je nachdem, was es gibt) festgehalten:

- **„Story schreiben“** für eine Library-Komponente (Zustands-Checkliste, Vorlage aus Anhang B, a11y prüfen, `test:stories` laufen lassen)
- **„Test migrieren“** für einen Feature-Ordner (Stryker vorher → umbauen nach Regeln → Stryker nachher → Zahlen in PR)
- **„Seitenzustände testen“** (Pflichtzustände aus Phase 5)
- später **„Regeneration“** (Ablauf aus Phase 6)

### 1.3 Hooks und Scripts erweitern

In die vorhandenen Hooks/Scripts einhängen, Laufzeitbudget der Hooks beachten:

- Script `check:stories`: Jede Library-Komponente hat eine `*.stories.ts`. Startet als Report, wird nach Phase 2 zum Gate. Kann vom vorhandenen Hook nach Edits an Library-Dateien aufgerufen werden.
- Script `check:codegen`: Codegen-Output (Typen, Documents, Builder) ist aktuell zum Schema (Codegen laufen lassen, `git diff --exit-code`).
- Bei Edits an `*.stories.ts` bzw. Library-Komponenten: betroffene Story-Tests über den vorhandenen „betroffene Tests“-Mechanismus mitlaufen lassen (z. B. `vitest related` bzw. `--project storybook`).
- Stryker **nicht** in Hooks (zu langsam).

### 1.4 Deterministische Testumgebung

- `TZ` fest setzen (in `vitest.config` über `process.env.TZ` oder im CI-Script), feste Locale für i18n.
- Globales Setup: MSW-Server mit `onUnhandledRequest: 'error'`, `afterEach` reset.
- Faker (falls genutzt) mit festem Seed, `vi.setSystemTime` für datumsabhängige Logik.
- Ein Test-Helper, z. B. `test/render.ts`:
  - `renderWithApp(component, { route?, role?, scenario?, provide? })`
  - stellt echten Router (Memory-History, echte Routes), i18n, Library-Plugin und den App-weiten provide/inject-Kontext bereit (ggf. frischen Query-Client)
  - setzt modul-globalen Composable-State vor jedem Test zurück, solange es dieses Muster noch gibt
  - setzt Auth/Rolle über denselben Mechanismus wie die App (kein Mock von Guards)
  - Ein Referenztest pro Muster (Liste, Formular), der den Helper nutzt

### 1.5 Testdaten und Pact trennen

Eigener Ergänzungsplan: **`PACT-TESTDATA.md`**. Kurzfassung:

- Testdaten kommen aus dem Schema (`graphql-codegen-typescript-mock-data` + `listOf`), nicht aus Pact-Dateien.
- Ein Szenario-Katalog (TS, Schlüssel = Provider State) beschreibt jeden Zustand einer Operation einmal. Daraus entstehen Pact-Consumer-Tests und MSW-Handler.
- Alle Tests mit API-Bezug nutzen den echten urql-Client (Factory, frisch pro Test) mit MSW.
- Logik-Unit-Tests nutzen Builder direkt, ohne Netzwerk.

**DoD Phase 1:** Testregeln in der Agent-Doku, Lint-Regeln als `warn`, Agent-Workflows angelegt, `check:stories`/`check:codegen` in Scripts/Hooks, Test-Helper mit zwei Referenztests, Schritte 2–5 aus `PACT-TESTDATA.md` (Client-Factory, Builder, Szenario-Katalog, Pact-Pilot), CI grün.

---

## 6. Phase 2 – Storybook für die Component Library (Schwerpunkt)

### 2.1 Setup

```bash
npx storybook@latest init        # erkennt Vue 3 + Vite → @storybook/vue3-vite
npx storybook add @storybook/addon-a11y
npx storybook add @storybook/addon-vitest
```

- Prüfen, dass der Vite-Config der App wiederverwendet wird (Aliase, Plugins, CSS/Tokens). Abweichungen in `.storybook/main.ts` minimal halten.
- `.storybook/preview.ts`:
  - globale Styles und **Design Tokens** importieren
  - `setup()` aus `@storybook/vue3-vite`: Library-Plugin, i18n, Router (Memory-History) und den App-weiten provide/inject-Kontext registrieren
  - Decorator, der modul-globalen Composable-State (bzw. Query-Cache) pro Story zurücksetzt, damit Stories sich nicht gegenseitig beeinflussen
  - `parameters.a11y.test = 'todo'` zum Start (zeigt Verstöße, blockiert nicht), später `'error'`
  - Viewports für die Backoffice-relevanten Breiten
  - Für Feature-Stories später: `msw-storybook-addon` (`initialize()` + `mswLoader`) mit denselben Szenarien aus dem Katalog, frischer urql-Client pro Story
- Animationen/Transitions in Stories deaktivierbar machen (wichtig für Screenshots).
- Scripts: `storybook`, `build-storybook`, `test:stories` (Vitest-Projekt des Addons).
- CI-Job: `test:stories` im Browser Mode (Chromium). Laufzeit messen.

### 2.2 Story-Konventionen

- Datei neben der Komponente: `BaseSelect.stories.ts` (CSF3, TypeScript).
- `title` nach Library-Struktur (`Library/Forms/BaseSelect`), `tags: ['autodocs']`.
- **Pro Komponente eine Story je Zustand**, nicht je Prop-Kombination. Checkliste:
  - Default
  - alle Varianten/Größen, die es fachlich gibt
  - `disabled`, `readonly`, `loading`
  - Fehler/Validierung
  - leer (keine Optionen, kein Inhalt)
  - Grenzfälle: sehr langer Text, viele Elemente, Sonderzeichen/Umlaute
  - Slots mit realistischem Inhalt
- **Interaktion als `play`-Funktion**, nur über Rollen/Labels:
  - Tastaturbedienung (Tab, Enter, Escape, Pfeiltasten)
  - Fokus-Verhalten (Dialog fängt Fokus, gibt ihn zurück)
  - Events: `args` mit `fn()` und `expect(args.onUpdate…).toHaveBeenCalledWith(…)`
- Vorlage: **Anhang B**.

### 2.3 Reihenfolge der Komponenten

1. **Formular-Basis:** Input, Select, Checkbox, Radio, Textarea, DatePicker, Form-Field/Label/Error
2. **Aktionen und Feedback:** Button, Link, Toast/Notification, Alert, Badge, Spinner/Skeleton
3. **Overlays:** Dialog/Modal, Dropdown/Menu, Tooltip, Popover (Fokus und Escape testen)
4. **Daten:** Table/DataGrid (Sortierung, Auswahl, leer, loading, Pagination), Pagination, Filterleiste
5. **Layout/Navigation:** Tabs, Breadcrumb, Sidebar/Nav, Card, Page-Header

Priorisierung innerhalb der Gruppen: Häufigkeit der Nutzung in Features (`grep` der Imports) × Komplexität.

### 2.4 Vorhandene Library-Unit-Tests

- Tests, die Verhalten einer Library-Komponente prüfen, können in Play Functions wandern, wenn die Story ohnehin existiert. Keine Doppelpflege: entweder Story-Test oder Unit Test pro Verhalten.
- Reine Logik der Library (z. B. Formatierung, Positionsberechnung) bleibt Unit Test.

### 2.5 Feature-Stories (später, optional)

Nach der Library: Stories für zusammengesetzte Feature-Komponenten (z. B. `OrderTable` mit Filter) mit MSW-Szenarien pro Zustand. Das ist die visuelle Spezifikation der Features und ersetzt Figma für Bestandsseiten.

**DoD Phase 2:**
- Storybook läuft lokal und als statischer Build in CI.
- Gruppen 1–3 vollständig mit Zustands-Stories und Play Functions, Gruppen 4–5 begonnen.
- `test:stories` läuft in CI, a11y im Modus `todo`, Liste der a11y-Verstöße als Issue/Report.
- Workflow „Story schreiben“ (Phase 1.2) an den echten Erfahrungen nachgeschärft, `check:stories` für die Gruppen 1–3 als Gate aktiv.

---

## 7. Phase 3 – Visual Regression

- Nach Entscheidung (Abschnitt 4, Punkt 2):
  - **Lokal:** Vitest Browser Mode mit `toMatchScreenshot` auf Story-Ebene oder Playwright-Screenshots gegen den Storybook-Build. Baselines im Repo, Erzeugung **nur in einem festen Container** (Fonts, Rendering), nie lokal auf Dev-Rechnern.
  - **Chromatic:** Projekt anlegen, Token als CI-Secret, TurboSnap aktivieren.
- Stabilität: Animationen aus, feste Daten, feste Zeit, Webfonts vor dem Screenshot geladen, keine Zufallsdaten.
- Start mit Library-Stories, Diffs als Warnung. Blockierend erst, wenn zwei Wochen ohne Fehlalarme.

**DoD:** Screenshot-Baseline für alle Library-Stories, dokumentierter Update-Prozess („Baseline aktualisieren“ als bewusster Schritt im PR).

---

## 8. Phase 4 – Unit Tests glattziehen

### Vorgehen pro Ordner/Feature (ein PR pro Feature)

1. Stryker auf den Ordner: `npx stryker run --mutate "src/features/orders/**/*.{ts,vue}" --incremental`
2. Ergebnis lesen: überlebende Mutanten = nicht spezifiziertes Verhalten. Tests, die nur Interna prüfen, fallen meist dadurch auf, dass sie viel Code „abdecken“, aber wenig Mutanten töten.
3. Umbauen nach Regeln aus Anhang A:
   - Gruppe 1 (reine Logik): behalten, Lücken schließen
   - Gruppe 2 (öffentliche Schnittstelle): auf `renderWithApp` + Rollen-Queries modernisieren
   - Gruppe 3 (implementierungsgekoppelt): durch Verhaltenstests ersetzen, alte löschen
     - Prüft ein alter Test interne Logik über `wrapper.vm` (Methode, Computed, Watcher): entweder das **sichtbare Ergebnis** über die UI prüfen, oder, wenn die Logik viele Fälle hat, sie in eine reine Funktion bzw. ein Composable **herausziehen** und dort direkt testen (siehe „Wo wird Komponentenlogik getestet?“ in Anhang A). Das Herausziehen ist ein eigener Refactoring-Commit vor dem Testumbau.
   - Eigene und aus Pact generierte Mock-Daten ersetzen: Logik-Tests → Builder, Komponenten-/Seitentests → `useScenario` (Tabelle in `PACT-TESTDATA.md` Schritt 6)
4. Stryker erneut: Mutation Score darf **nicht sinken**. Vorher/Nachher-Zahlen in den PR.

### Konfiguration

- `stryker.config.json` mit `@stryker-mutator/vitest-runner`, `incremental: true`, Report als HTML-Artefakt in CI.
- Lauf nightly über das ganze Repo oder manuell pro Ordner, nicht bei jedem PR.

**DoD:** Alle Features umgebaut, Mutation Score je Ordner dokumentiert, Lint-Regeln für Tests auf `error`.

---

## 9. Phase 5 – Feature- und Flow-Tests

### 5.1 Seiten-/Feature-Tests (Vitest + Testing Library)

Pro Seite mindestens diese Szenarien, jeweils über `useScenario` aus dem Szenario-Katalog:

| Zustand | Erwartung |
|---|---|
| loading | Skeleton/Spinner sichtbar |
| leer | Leerzustand mit Handlungsaufforderung |
| Erfolg | Daten korrekt dargestellt (Format, Sortierung) |
| Fehler (GraphQL-Error, Netzwerkfehler) | Fehlermeldung, Retry möglich |
| keine Berechtigung (`FORBIDDEN` / fehlende Rolle) | Seite/Aktion nicht verfügbar, Guard greift |
| Validierungsfehler (`BAD_USER_INPUT` oder Payload-Union, je nach Backend-Konvention) | Feldfehler am richtigen Feld |

Gemeinsame Muster als wiederverwendbare Test-Helper, damit nicht jedes Feature sie neu erfindet:
- Tabelle: sortieren, filtern, paginieren, Zeile auswählen, Bulk-Aktion
- Formular: Pflichtfelder, Client-Validierung, Server-Validierung, Abbrechen mit ungespeicherten Änderungen, erfolgreiches Speichern → Navigation/Toast

### 5.2 User Flows (Playwright)

- 2–3 geschäftskritische Flows (Kandidaten aus dem Audit), z. B. „Bestellung suchen → öffnen → Status ändern → in Liste sichtbar“.
- Gegen `vite build --mode test` + `vite preview`, MSW im Browser nur in diesem Mode aktiv.
- Ein Flow pro Rolle, wo Rollen das Verhalten ändern.
- `--trace off` als Standard, Trace nur beim Debuggen.

**DoD:** Jede Seite hat die Zustandstests, 2–3 Playwright-Flows laufen in CI.

---

## 10. Phase 6 – Feature-Specs und Regenerations-Übung

### 6.1 Feature-Specs

- Pro Feature `docs/features/<feature>.md` nach **Anhang C**.
- Akzeptanzkriterien verweisen auf konkrete Testnamen (Seiten-Tests, Stories, Playwright).
- Bestehende Doku verlinken, nicht duplizieren.

### 6.2 Regenerations-Übung

Für jede der 2–3 Kandidatenseiten:

1. Spec, Seiten-Tests, Stories und Szenarien sind vollständig und grün.
2. In einem eigenen Branch den Feature-Code löschen (Library, Tests, Spec, Pact bleiben).
3. Den Feature-Code **nur** aus Spec + Tests + Pact/MSW + Library neu erzeugen. Dafür einen frischen Agent-Kontext ohne Zugriff auf den alten Code verwenden.
4. Bewerten:
   - Tests grün?
   - Screenshots gleich (Visual Regression)?
   - a11y ohne neue Verstöße?
   - Differential Check: alte und neue Implementierung mit denselben Szenarien vergleichen (gleiche Requests, gleiche sichtbare Ausgabe)
5. Jede Abweichung ist eine **Lücke in der Spezifikation** → Spec/Test ergänzen, nicht den neuen Code anpassen.
6. Ergebnis im Regenerations-Log (Ort nach Doku-Konvention): Seite, Lücken, ergänzte Tests, Prompt/Modell/Datum.

Der neu erzeugte Code wird **nicht** automatisch gemergt. Ziel ist die Lückenliste.

---

## 11. Phase 7 – CI-Gates und Metriken

| Gate | Start | Ziel |
|---|---|---|
| Typecheck (`vue-tsc`), Lint inkl. Test-Regeln | vermutlich vorhanden | blockierend |
| Unit + Seiten-Tests | blockierend | blockierend |
| Pact Consumer + `can-i-deploy` | prüfen | blockierend |
| Story-Tests (Play Functions) | blockierend ab Phase 2 | blockierend |
| a11y | `todo` | `error` |
| Visual Regression | Warnung | blockierend |
| Playwright-Flows | blockierend für die 2–3 Flows | blockierend |
| Mutation Score | nightly, Report | Score darf pro Ordner nicht sinken |

**Metriken (monatlich, Ort nach Doku-Konvention; wenn möglich per Script erzeugt und vom Doku-Workflow aktualisiert):**
- Anteil Library-Komponenten mit vollständigen Zustands-Stories
- a11y-Verstöße (Anzahl, Trend)
- Mutation Score je Feature
- Anteil Seiten mit vollständigen Zustandstests
- Anteil Endpunkte mit Pact-Interaktion inkl. Fehler-Szenarien
- Regenerations-Rate: erfolgreich neu erzeugte Seiten / versuchte Seiten

---

## 12. Was der Agent nicht tun soll

- Pact-Dateien als Datenquelle für Tests nutzen oder große Testdaten-Objekte von Hand schreiben statt Builder zu verwenden
- den urql-Client oder `useQuery` mocken statt MSW mit echtem Client zu nutzen
- Snapshot-Tests auf DOM/HTML neu einführen
- `data-testid` als Standard-Selektor einführen (nur als letzte Option, wenn es keine sinnvolle Rolle/Label gibt, und dann begründet)
- Tests an CSS-Klassen, Komponenten-Interna oder `wrapper.vm` koppeln
- a11y-Regeln global deaktivieren, um grün zu werden (Ausnahmen nur pro Story mit Kommentar und Issue)
- Screenshot-Baselines auf einem Dev-Rechner erzeugen
- mehrere Phasen in einem PR mischen
- Tests skippen oder `retry` erhöhen, um Flakiness zu verstecken

---

## Anhang A – Testregeln für die Agent-Doku

```markdown
## Testing

### Grundsatz
Tests prüfen Verhalten an der öffentlichen Schnittstelle, nie die Implementierung.
Ein Test muss grün bleiben, wenn die Komponente bei gleichem Verhalten komplett neu geschrieben wird.

### Testarten und wo sie hingehören
| Was | Wie | Ort |
|---|---|---|
| Reine Logik (Formatter, Validatoren, Mapper, Composables ohne DOM) | klassischer Vitest-Unit-Test | neben der Datei, `*.test.ts` |
| Library-Komponente: Zustände, Interaktion, a11y | Story + play-Funktion | `*.stories.ts` neben der Komponente |
| Feature-Komponente / Seite | Vitest + Testing Library über `renderWithApp` | `*.test.ts` im Feature-Ordner |
| Geschäftskritischer Flow | Playwright | `e2e/` |

### Regeln
- Queries in dieser Reihenfolge: `getByRole` → `getByLabelText` → `getByText` → `getByTestId` (nur begründet).
- Interaktion nur mit `userEvent`, nicht mit `fireEvent` oder direkten Methodenaufrufen.
- Testdaten immer aus Codegen-Buildern (`aUser()`, `listOf`), nie aus Pact-Dateien.
- Netzwerk nur über `useScenario(<katalog>, '<provider state>')` mit echtem urql-Client. Logik-Unit-Tests haben kein Netzwerk.
- Router, i18n und geteilter Zustand (Composables, provide/inject) immer echt über `renderWithApp`. Startzustand über `provide` setzen ist erlaubt, eigene Composables mocken nicht.
- Neue Composables mit geteiltem Zustand nicht als modul-globales Singleton bauen, sondern über provide/inject oder eine Factory, damit Tests und Stories isoliert bleiben.
- In Komponenten- und Seitentests verboten: `shallowMount`, `wrapper.vm`, DOM-Snapshots, `vi.mock` auf eigene Module, Selektoren über CSS-Klassen oder `data-v-*`.
- Erlaubte Ausnahmen für `vi.mock` in Komponenten-/Seitentests: <Liste pflegen, z. B. Chart-Bibliothek, Rich-Text-Editor>.
- Logik-Unit-Tests: `vi.mock` auf eigene Module nur mit Begründung. Braucht reine Logik Mocks, ist sie meist nicht rein: lieber die Seiteneffekte herausziehen.
- Unit Tests testen ein Modul über seine Exporte, nicht interne Hilfsfunktionen.

- Zeit: `vi.useFakeTimers` / `vi.setSystemTime`. Keine echten Timeouts, kein `Math.random` ohne Seed.
- Jede Seite testet: loading, leer, Erfolg, Fehler, keine Berechtigung (und Validierungsfehler bei Formularen).
- Neue API-Zustände entstehen als Szenario im Katalog. Vertrags-Szenarien landen automatisch im Pact, Darstellungsvarianten nur in MSW.

### Wo wird Komponentenlogik getestet?
„Intern“ gibt es für Tests nicht. Logik ist entweder **sichtbar** (dann über die Komponente testen) oder **eigenständig** (dann mit eigener Schnittstelle testen). Was keine sichtbare Wirkung hat, braucht keinen Test. Überlebende Stryker-Mutanten zeigen, ob es fehlende Tests oder toten Code gibt.

| Logik in der Komponente | Test |
|---|---|
| Wenige Fälle mit sichtbarer Wirkung (Computed für Anzeige, `v-if`, offen/zu) | über die Komponente: Story oder `renderWithApp`, Wirkung über Rollen und Attribute prüfen (`aria-expanded`, sichtbarer Text, `disabled`) |
| Viele Fälle, Regeln, Berechnungen (Filter, Validierung, Preis-/Statuslogik) | als reine Funktion oder Composable herausziehen und dort direkt testen, gern mit `test.each` oder fast-check. Der Komponententest prüft dann nur noch die Verdrahtung mit 1–2 Fällen. |
| Composable mit Lifecycle (`onMounted`, `watch`) | direkt testen über einen kleinen Host-Helper (`withSetup`), Rückgabewerte sind die Schnittstelle |
| Seiteneffekt (Watcher löst Request aus, Debounce) | Wirkung am Rand prüfen: Welcher Request kam bei MSW an (Pfad, Query, Body)? Zeit über Fake-Timers. Keinen Spy auf die interne Funktion setzen. |
| Events nach außen | `emitted()` bzw. `fn()`-Args in Stories, gehört zur öffentlichen Schnittstelle |

Faustregel: Wer etwas „intern“ testen will, hat meist eine fehlende Grenze gefunden. Triviale Logik deshalb aber nicht herausziehen: Ein Computed mit zwei Zweigen wird einfach über zwei Fälle in der UI getestet.

### Stories
- Eine Story pro Zustand. Pflicht: Default, Varianten, disabled, loading, Fehler, leer, langer Text.
- Interaktion und Tastaturbedienung als `play`-Funktion.
- a11y-Ausnahmen nur pro Story mit Kommentar und Issue-Link.

### Spec first
Änderungen an Verhalten beginnen mit der Spezifikation: Feature-Spec, Test oder Story zuerst, dann der Code.
```

---

## Anhang B – Story-Vorlage (Storybook 9+)

```ts
import type { Meta, StoryObj } from '@storybook/vue3-vite'
import { expect, fn } from 'storybook/test'
import BaseSelect from './BaseSelect.vue'

const options = [
  { value: 'open', label: 'Offen' },
  { value: 'shipped', label: 'Versendet' },
]

const meta = {
  title: 'Library/Forms/BaseSelect',
  component: BaseSelect,
  tags: ['autodocs'],
  args: { label: 'Status', options, 'onUpdate:modelValue': fn() },
} satisfies Meta<typeof BaseSelect>

export default meta
type Story = StoryObj<typeof meta>

export const Default: Story = {}
export const Disabled: Story = { args: { disabled: true } }
export const WithError: Story = { args: { error: 'Bitte einen Status wählen' } }
export const Empty: Story = { args: { options: [] } }
export const LongLabels: Story = {
  args: { options: [{ value: 'x', label: 'Sehr langer Statusname, der umbrechen oder abgeschnitten werden muss' }] },
}

export const KeyboardSelect: Story = {
  play: async ({ canvas, userEvent, args }) => {
    await userEvent.click(canvas.getByRole('combobox', { name: 'Status' }))
    await userEvent.keyboard('{ArrowDown}{Enter}')
    await expect(args['onUpdate:modelValue']).toHaveBeenCalledWith('shipped')
    await expect(canvas.getByRole('combobox', { name: 'Status' })).toHaveTextContent('Versendet')
  },
}
```

Props, Event-Namen und Rollen an die echte Komponente anpassen. Wenn die Komponente keine passende Rolle hat, ist das ein a11y-Befund, kein Grund für `data-testid`.

---

## Anhang C – Feature-Spec-Vorlage

```markdown
# Feature: <Name>

## Ziel
Wofür gibt es das Feature, wer nutzt es (Rolle)?

## Nicht-Ziele
Was ausdrücklich nicht dazugehört.

## Rollen und Berechtigungen
| Rolle | sehen | bearbeiten | weitere Aktionen |
|---|---|---|---|

## User Flows
1. …

## Zustände
| Zustand | Auslöser (Provider State) | Erwartete UI |
|---|---|---|
| loading | – | … |
| leer | `no orders` | … |
| Fehler | `server error` | … |
| keine Berechtigung | `forbidden` | … |

## Verwendete Library-Komponenten
- …

## API
Pact-Interaktionen / Endpunkte: …

## Fachliche Regeln und implizites Wissen
„Muss so sein, weil …“ – Workarounds, Kundenwünsche, Eigenheiten fremder Systeme.

## Akzeptanzkriterien
- [ ] … → `src/features/<feature>/<Page>.test.ts › <Testname>`
- [ ] … → Story `Features/<Feature>/<Story>`
- [ ] … → `e2e/<flow>.spec.ts`
```

---

## Anhang D – Audit-Report-Vorlage

```markdown
# Test-Audit Backoffice – <Datum>

## Zusammenfassung
3–5 Sätze: Wo steht das Repo, größte Lücke, empfohlener nächster Schritt.

## Status je Schicht
| Schicht | Status | Befund | Beleg (Datei/Zahl) |
|---|---|---|---|
| Absicht/Doku | | | |
| Agent-Setup (Hooks, Scripts, Doku-Workflow) | | | |
| Geteilter Zustand / Test-Isolation | | | |
| Schnittstellen/Pact | | | |
| Provider-Verifikation | | | |
| Mock-Szenarien | | | |
| Component Library | | | |
| Design Tokens | | | |
| Unit Tests | | | |
| Feature-/Seitentests | | | |
| User Flows | | | |
| Visual Regression | | | |
| a11y | | | |
| CI-Gates | | | |

## Kennzahlen
- Testdateien: … / Laufzeit: … / Coverage: …
- shallowMount: … · wrapper.vm: … · DOM-Snapshots: … · vi.mock eigener Module: …
- Library-Komponenten: … / davon mit Tests: …
- Provider States: … (Liste im Anhang)
- Endpunkte ohne Pact-Interaktion: …

## Abweichungen von den Annahmen des Plans
- …

## Top-5-Risiken
1. …

## Vorschläge zu den Entscheidungspunkten
1. Ort von Storybook: … weil …
…

## Empfohlene Reihenfolge
…

## Anhang
- Klassifizierung der Testdateien (Gruppe 1/2/3)
- Liste der Provider States
- Regenerations-Kandidaten
```

---

## Anhang E – Vorgeschlagener PR-Schnitt

1. `docs: test audit` (nur der Audit-Report)
2. `docs: testing rules` in der Agent-Doku + Lint-Regeln als `warn`
3. `chore: agent workflows + check:stories / check:codegen in scripts and hooks`
4. `test: deterministic setup + renderWithApp + reference tests`
5. `test: client factory, schema builders, scenario catalogue, pact pilot` (mehrere PRs, siehe `PACT-TESTDATA.md` Abschnitt 6)
6. `chore: storybook setup (vue3-vite, a11y, vitest addon, CI job)`
7. `test(stories): form components` → 8. `actions/feedback` → 9. `overlays` → 10. `data` → 11. `layout`
12. `test: visual regression baseline`
13. ff. `test(<feature>): migrate unit tests` (ein PR pro Feature, mit Stryker-Zahlen)
14. ff. `test(<feature>): page state tests`
15. `test(e2e): playwright flows`
16. `docs(features): specs` + Regenerations-Log
