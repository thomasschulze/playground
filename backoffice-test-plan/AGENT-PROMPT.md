# Auftrag: Test- und Spezifikationsstrategie im Backoffice umsetzen

Ziel: Verhalten, Zustände und Aussehen des Frontends sollen so vollständig maschinell spezifiziert sein, dass sich Feature-Code an den Modulgrenzen aus Spezifikation, Tests, Verträgen und Component Library neu erzeugen lässt. Dafür kommen Storybook für die Library (erster Schwerpunkt), Testdaten aus dem GraphQL-Schema statt aus Pact-Dateien, ein gemeinsamer Szenario-Katalog für Pact und MSW, aufgeräumte Unit Tests und Verhaltenstests für Seiten.

## Vorgehen

1. **Repo lesen:** Agent-Doku, vorhandene Test-Helper, Scripts, Hooks, Konfigurationen (Vitest, Codegen, Pact, ESLint, CI). Was dokumentiert ist, gilt. **Vorhandenes wiederverwenden und erweitern, nichts parallel bauen.** Gibt es einen Helper schon (Render-Helper, Listen-Helper, MSW-Setup …), wird er erweitert statt ersetzt.
2. **Architekturfragen gesammelt stellen** (Liste unten), aber nur die, die das Repo nicht schon beantwortet. Schritte, die von einer offenen Frage abhängen, warten auf die Antwort. Unabhängige Schritte (z. B. Storybook für die Library) starten sofort.
3. **Umsetzen**, Schritt für Schritt, je ein kleiner PR mit grüner CI. Doku über den vorhandenen Doku-Workflow aktualisieren. Weicht das Repo von einer Annahme dieses Auftrags ab, gilt das Repo; melde die Abweichung kurz.

## Architekturfragen (nur stellen, wenn offen)

1. **Storybook-Ort:** im App-Repo oder im Library-Paket, falls die Library ein eigenes Paket/Repo ist?
2. **Visual Regression:** lokal (Vitest Browser Mode `toMatchScreenshot` oder Playwright, Baselines im Repo) oder Chromatic (Kosten, externe Speicherung von Screenshots)?
3. **urql-Client:** Falls er ein modul-globales Singleton ist: Umbau auf eine Factory (`createAppClient()`), die App und Tests gleichermaßen nutzen?
4. **Composables mit modul-globalem Zustand:** Umbau auf provide/inject bzw. Factory oder vorerst Reset-Hook im Test-Setup?
5. **Pact-Umfang:** Verträge für alle Operationen oder nur für solche mit fachlich relevantem Verhalten (Filter, Mutationen, Berechtigungen), während Struktur über Schema-Validierung abgedeckt wird? Und: Provider-State-Namen mit dem Backend-Team abstimmen?
6. **Pact-Dateien:** weiter einchecken oder nur zum Broker veröffentlichen?
7. **MSW:** bei v2 bleiben oder auf v3 migrieren (ESM-only, `msw/graphql`)?
8. **Extrahierte Logik:** Wo leben reine Funktionen/Composables, die aus Komponenten herausgezogen werden (Konvention für neue Modulgrenzen)?
9. **Testarten trennen:** Falls es keine Konvention gibt, die Logik-Tests und Komponenten-/Seitentests per Glob unterscheidbar macht: welche einführen?
10. **Neue Abhängigkeiten**, die nicht in diesem Auftrag genannt sind (z. B. Fishery), und **Gates:** ab wann a11y, Visual Diffs und Mutation Score blockieren.

## Zielbild

```
schema.graphql ─codegen─► Typen + typisierte Documents + Builder (aUser() …)
                                    │
          ┌─────────────────────────┼──────────────────────────┐
          ▼                         ▼                          ▼
  Logik-Unit-Tests          Szenario-Katalog (TS)       Library-Stories
  Builder direkt            Schlüssel = Provider State  Props/args, keine API
                              │                 │
                              ▼                 ▼
                    Pact-Consumer-Tests     MSW-Handler (echter urql-Client)
                    (echter Client)         → Vitest, Storybook, Playwright
                              │
                              ▼
                    pact.json → Broker → Provider-Verifikation → can-i-deploy
```

| Testart | Daten | Netzwerk |
|---|---|---|
| Logik-Unit-Test (reine Funktionen, Composables ohne API) | Builder / `listOf` / schlichte Objekte | keins |
| Library-Komponente | Story mit Props/`args` + `play` | keins |
| Feature-Komponente, Seite, Composable mit `useQuery` | Szenario (+ typisierte Overrides) | MSW, echter urql-Client, frisch pro Test |
| Feature-Story | Szenario | `msw-storybook-addon`, frischer Client pro Story |
| User Flow | Szenario | Playwright gegen Test-Build mit MSW |
| Pact-Consumer-Test | Vertrags-Szenario + Matcher | Pact-Mock-Server, echter Client |

Die Pact-Datei ist nur noch ein Artefakt für den Broker und **keine Datenquelle** für Tests. Die Design-Wahrheit ist die Library mit ihren Stories, nicht Figma.

## Testregeln (in die Agent-Doku übernehmen, an Vorhandenes anpassen)

- Tests prüfen Verhalten an der öffentlichen Schnittstelle. Ein Test muss grün bleiben, wenn die Komponente bei gleichem Verhalten neu geschrieben wird.
- Queries: `getByRole` → `getByLabelText` → `getByText` → `getByTestId` (nur begründet). Interaktion nur mit `userEvent`.
- Router, i18n und geteilter Zustand immer echt über den vorhandenen Render-Helper. Eigene Composables und den urql-Client nicht mocken.
- In Komponenten- und Seitentests verboten: `shallowMount`, `wrapper.vm`, DOM-Snapshots, `vi.mock` auf eigene Module oder `@urql/*`, Selektoren über CSS-Klassen/`data-v-*`. Ausnahmen (z. B. Chart-Bibliothek, Rich-Text-Editor) werden gelistet.
- Logik-Unit-Tests: Modul über seine Exporte testen. `vi.mock` auf eigene Module nur mit Begründung. Braucht reine Logik Mocks, ist sie meist nicht rein.
- `emitted()` bzw. `fn()`-Args sind öffentliche Schnittstelle und dürfen geprüft werden.
- Testdaten immer aus Codegen-Buildern, nie aus Pact-Dateien, keine großen handgeschriebenen Objektliterale.
- Neue API-Zustände entstehen als Szenario im Katalog. Vertrags-Szenarien gehen in Pact und MSW, Darstellungsvarianten (`contract: false`) nur in MSW.
- Seiteneffekte am Rand prüfen: Welche Operation mit welchen Variablen kam bei MSW an? Keine Spies auf interne Funktionen oder `executeQuery`.
- Determinismus: feste Zeitzone und Locale, `vi.useFakeTimers`/`vi.setSystemTime`, feste Scalar-Werte, kein Zufall ohne Seed.
- Jede Seite testet: loading, leer, Erfolg, Fehler (GraphQL-Error und Netzwerk), keine Berechtigung, bei Formularen Validierungsfehler.
- Spec first: Verhaltensänderungen beginnen mit Spec, Test oder Story, dann Code.

**Wo wird Komponentenlogik getestet?** „Intern“ gibt es für Tests nicht.

| Logik | Test |
|---|---|
| wenige Fälle mit sichtbarer Wirkung | über die Komponente (Rollen, Text, `aria-expanded`, `disabled`) |
| viele Fälle, Regeln, Berechnungen | herausziehen in reine Funktion/Composable, dort direkt testen (`test.each`, fast-check); Komponententest prüft nur die Verdrahtung |
| Composable mit `watch`/`onMounted` | direkt über einen kleinen Host-Helper |
| Seiteneffekt, Debounce | Wirkung bei MSW + Fake-Timers |
| keine sichtbare Wirkung | kein Test; Stryker zeigt fehlenden Test oder toten Code |

Triviales nicht herausziehen. Herausziehen ist ein eigener Refactoring-Commit vor dem Testumbau.

## Schritte

### 1. Regeln maschinell absichern
- Testregeln in die Agent-Doku.
- ESLint (Flat Config), zunächst `warn`, getrennt nach Testart:
  - alle Tests: `@vitest/eslint-plugin` (u. a. `no-focused-tests`, `no-disabled-tests`, `expect-expect`, `valid-expect`, `no-conditional-expect`)
  - Komponenten-/Seitentests: `eslint-plugin-testing-library` (Vue) + Verbote per `no-restricted-imports`/`no-restricted-syntax`
  - Logik-Tests: nur Hygiene, `vi.mock('@/…')` als `warn` mit begründetem Disable
  - Import-Grenzen: Pact-JSON in keinem Test, `@pact-foundation/pact` nur in `*.pact.test.ts`, Szenario-Katalog nicht in Logik-Tests
- Wiederholbare Agent-Workflows im vorhandenen Format (Skill/Command o. Ä.): „Story schreiben“, „Test migrieren“, „Seitenzustände testen“, später „Regeneration“.
- In vorhandene Scripts/Hooks einhängen: `check:stories` (jede Library-Komponente hat Stories, erst Report, später Gate), `check:codegen` (Codegen-Output aktuell). Stryker nie in Hooks.

### 2. Storybook für die Component Library
- `npx storybook@latest init` (`@storybook/vue3-vite`), `npx storybook add @storybook/addon-a11y`, `npx storybook add @storybook/addon-vitest`. Vite-Konfiguration der App wiederverwenden.
- `preview.ts`: Styles und Design Tokens, `setup()` mit Library-Plugin, i18n, Router (Memory-History), App-Kontext; Decorator, der geteilten Zustand pro Story zurücksetzt; `a11y.test: 'todo'`; Animationen abschaltbar.
- Pro Komponente eine Story je Zustand: Default, Varianten, disabled, readonly, loading, Fehler, leer, langer Text/viele Elemente/Umlaute, realistische Slots. Interaktion, Tastatur und Fokus als `play` (`canvas`, `userEvent`, `fn()` aus `storybook/test`). Fehlt eine passende Rolle, ist das ein a11y-Befund, kein Grund für `data-testid`.
- Reihenfolge: Formular-Basis → Aktionen/Feedback → Overlays (Fokus, Escape) → Tabellen/Pagination/Filter → Layout/Navigation; innerhalb nach Nutzungshäufigkeit.
- Library-Unit-Tests, die Verhalten prüfen, wandern in `play`, sobald die Story existiert. Keine Doppelpflege.
- CI-Job für die Story-Tests (Browser Mode, Chromium). a11y-Verstöße als Liste festhalten.

### 3. Testdaten aus dem Schema
- `graphql-codegen-typescript-mock-data` in die vorhandene Codegen-Konfiguration: `addTypename: true`, `terminateCircularRelationships: true`, feste Werte für eigene Scalars, statischer Modus.
- `listOf(build, count, overrides)` mit eindeutigen IDs, falls es keinen solchen Helper gibt. Graphcache braucht eindeutige `id` + `__typename`, Typen ohne `id` brauchen `keys`.

### 4. Echter Client und Szenario-Katalog
- Vorhandenen Render-Helper erweitern: pro Test ein frischer urql-Client mit den Produktions-Exchanges, über MSW angebunden.
- Szenario-Katalog pro Operation, typisiert über das Document (`VariablesOf`/`ResultOf`):

  ```ts
  export const users = defineScenarios(UsersDocument, {
    'active users exist': { variables: { filter: { status: 'ACTIVE' } },
      result: { data: { users: listOf(aUser, 3, () => ({ status: 'ACTIVE' })) } },
      pact: { exact: ['users[].status'] } },
    'no users': { variables: { filter: { status: 'ACTIVE' } }, result: { data: { users: [] } } },
    'user lacks permission': { variables: { filter: { status: 'ACTIVE' } },
      result: { data: null, errors: [{ message: 'Forbidden', extensions: { code: 'FORBIDDEN' } }] } },
    'many users': { contract: false, variables: { filter: { status: 'ACTIVE' } },
      result: { data: { users: listOf(aUser, 100) } } },
  })
  ```
- `useScenario(set, state, override?)` registriert MSW-Handler über `graphql.link(url).query/mutation(Document, …)` (nicht `graphql.operation`, das fängt alles ab), prüft Variablen strikt und zeichnet Operationen auf. Ladezustand: `delay('infinite')`, Netzwerkfehler: `HttpResponse.error()`. `onUnhandledRequest: 'error'`.
- Pilot: eine Listenseite und eine Formularseite (Mutation).

### 5. Pact aus dem Katalog (Pilot)
- Für jedes Vertrags-Szenario: `PactV4().addGraphQLInteraction().given(state).withOperation(…).withQuery(…).withVariables(…)`, Ausführung über den echten Client gegen den Pact-Mock-Server, Ergebnis gegen das Szenario prüfen.
- **Query-Text:** Pact vergleicht exakt, urql fügt `__typename` ein → `print(formatDocument(Document))`. Persisted Queries im Contract-Test aus. Im Zweifel den gesendeten Request einmal mitschneiden.
- **Matcher:** standardmäßig `like`/`eachLike`, exakt nur Werte, nach denen die UI verzweigt (`pact.exact`). Fehler-Szenarien nur, wenn das FE sie unterschiedlich behandelt; Netzwerkfehler nie.
- Erst weiter, wenn die Provider-Verifikation für den Pilot grün ist.

### 6. Visual Regression
Nach Antwort auf Frage 2. Baselines nur in festem Container, Animationen aus, feste Daten/Zeit, Fonts geladen. Erst Warnung, blockierend nach stabiler Phase.

### 7. Tests migrieren (ordnerweise, ein PR pro Feature)
- Stryker auf den Ordner (`--incremental`), umbauen, Stryker erneut. Der Mutation Score darf nicht sinken, Vorher/Nachher-Zahlen gehören in den PR.

| Heute | Ziel |
|---|---|
| Logik-Test nutzt Pact-generierte Daten | Builder / schlichte Objekte |
| Komponenten-/Seitentest nutzt Pact-Daten oder übergibt sie als Props | `useScenario` + Render-Helper |
| `vi.mock('@urql/vue')`, gemocktes `useQuery`, Mock-Client | `useScenario`, echter Client |
| Spy auf `executeQuery` | Variablenprüfung im Szenario / aufgezeichnete Operationen |
| `wrapper.vm`-Test auf interne Logik | sichtbares Ergebnis oder Logik herausziehen |
| Consumer-Test mit handgeschriebenem Query-String | katalogbasierter Pact-Test |

- Danach den alten Generator Pact → Mock-Daten entfernen.

### 8. Seitenzustände und Flows
- Jede Seite: die Pflichtzustände aus den Testregeln, über Szenarien. Gemeinsame Test-Muster für Tabellen (sortieren, filtern, paginieren, Auswahl, Bulk-Aktion) und Formulare (Validierung, Server-Fehler, ungespeicherte Änderungen, Speichern → Navigation/Toast).
- Rollen: Szenarien pro relevanter Rolle, Guards echt.
- Playwright: 2–3 geschäftskritische Flows gegen den Test-Build mit MSW (nie im Produktions-Bundle), `--trace off` als Standard.

### 9. Feature-Specs und Regenerations-Übung
- Pro Feature eine kurze Spec im vorhandenen Doku-Format: Ziel, Nicht-Ziele, Rollen, Flows, Zustände (mit Szenario-Namen), genutzte Library-Komponenten, implizites Wissen, Akzeptanzkriterien mit Verweis auf Tests/Stories.
- Für 2–3 einfache Seiten: Feature-Code im eigenen Branch löschen, in frischem Kontext nur aus Spec, Tests, Szenarien und Library neu erzeugen, Tests/Screenshots/a11y vergleichen. Jede Abweichung ist eine Spec-Lücke, die geschlossen wird. Den neuen Code nicht mergen. Ergebnis protokollieren.

### 10. CI-Kette und Gates
Codegen aktuell → Typecheck → Operationen gegen Backend-Schema validieren → Lint → Unit/Komponenten → Story-Tests → Pact-Consumer + Veröffentlichung mit Branch/Commit → `can-i-deploy` vor Deploy → `record-deployment`. Neue Gates starten als Warnung und werden scharf geschaltet, sobald der Bestand sauber ist (nach Antwort auf Frage 10). Stryker nightly.

## Nicht tun
- Tests löschen ohne gleichwertigen Ersatz; Tests skippen oder `retry` erhöhen gegen Flakiness.
- Produktionslogik für Testbarkeit ändern, außer als eigener, beschriebener PR.
- a11y-Regeln global abschalten; Baselines auf Dev-Rechnern erzeugen.
- Mehrere Schritte in einem PR mischen.
- Architekturentscheidungen aus der Liste oben selbst treffen.

## Fertig, wenn
- Library-Komponenten haben vollständige Zustands-Stories mit `play`, Story-Tests und a11y laufen in CI.
- Kein Test nutzt Pact-Dateien als Daten; alle Testdaten kommen aus Codegen-Buildern; der alte Generator ist entfernt.
- Szenario-Katalog deckt die Pflichtzustände aller Seiten ab; Pact-Tests laufen über den echten Client und werden vom Provider verifiziert; `can-i-deploy` blockiert.
- Unit Tests sind migriert, Mutation Score je Ordner dokumentiert, Lint-Regeln auf `error`.
- 2–3 Playwright-Flows und mindestens eine Regenerations-Übung sind durchgeführt.
