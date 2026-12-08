# Ergänzungsplan: Pact-Integration verbessern, Testdaten von Pact trennen

> **Für den ausführenden Agent.** Dieser Plan ergänzt `PLAN.md` und ersetzt dort den Abschnitt „1.5 Pact → MSW-Szenarien“. Die Arbeitsregeln aus `PLAN.md` (Abschnitt 0) gelten auch hier: erst Audit, dann kleine PRs. Pfade sind Platzhalter, es gelten die Konventionen des Repos.

---

## 0. Ausgangslage und Annahmen

| Bereich | Annahme (im Audit bestätigen) |
|---|---|
| API | **GraphQL**, Client **urql** (`@urql/vue`), ggf. mit Graphcache |
| Typen | GraphQL Code Generator: TS-Typen und typisierte Documents (`UsersDocument`) |
| Contract Tests | Pact, Consumer-Seite im FE |
| Heute | Aus den **Pact-Dateien** werden Mock-Daten erzeugt, die **Unit Tests** direkt nutzen |
| Ziel | Testdaten kommen aus dem **Schema** (Codegen-Builder), Pact prüft nur noch den Vertrag |

Gibt es neben GraphQL auch REST-Endpunkte, gilt für diese weiter der REST-Teil von `PLAN.md`. Die Trennung von Testdaten und Pact (Abschnitt 2) gilt für beide.

---

## 1. Warum die heutige Kopplung ein Problem ist

1. **Falsche Richtung.** Die Pact-Datei ist das *Ergebnis* der Consumer-Tests und für Broker und Provider-Verifikation gedacht. Wenn Tests aus ihr Daten ziehen, die sie selbst erzeugt haben, entsteht ein Kreis: Eine Pact-Änderung bricht Tests, die mit dem Vertrag nichts zu tun haben.
2. **Schlechte Testdaten.** Pact-Beispiele sind absichtlich minimal: ein Listenelement, nur die genutzten Felder, Werte nur „vom Typ her richtig“. Für Tabellen mit 25 Zeilen, lange Texte, Rollen oder Grenzfälle taugen sie nicht.
3. **Falsche Zuständigkeit.** Ob Felder und Typen stimmen, ist bei GraphQL Sache des **Schemas**. Pact bringt nur dort Mehrwert, wo es um **Verhalten** geht: Provider States, leere Liste statt `null`, Fehlercodes, Berechtigungen.
4. **Logik-Unit-Tests brauchen gar kein API-Format.** Eine reine Funktion `filterUsers(users, criteria)` braucht `User`-Objekte, keine Pact-Antwort.

---

## 2. Zielbild: klare Rollenverteilung

```
schema.graphql ──codegen──► TS-Typen + typisierte Documents + Builder (aUser(), anOrder() …)
                                              │
              ┌───────────────────────────────┼─────────────────────────────┐
              ▼                               ▼                             ▼
   Logik-Unit-Tests                 Szenario-Katalog (TS)            Library-Stories
   Builder / listOf direkt          pro Operation und Zustand        Props / args, keine API
                                     │                    │
                                     ▼                    ▼
                         Pact-Consumer-Tests         MSW-Handler
                         (echter urql-Client         (echter urql-Client)
                          gegen Pact-Mock-Server)     ├─ Vitest Komponenten-/Seitentests
                                     │                ├─ Storybook Feature-Stories
                                     ▼                └─ Playwright
                         pact.json ──► Broker ──► Provider-Verifikation ──► can-i-deploy
```

| Quelle | Aufgabe | Wird genutzt von |
|---|---|---|
| **Schema + Codegen** | Struktur, Typen, Documents, **alle Testdaten** (Builder) | allen Testarten |
| **Validierung der Operationen gegen das Backend-Schema** | strukturelle Kompatibilität (Felder existieren, Typen passen) | CI, für **alle** Operationen |
| **Szenario-Katalog** | *einmalige* Definition „Operation X im Zustand Y“, Schlüssel = Provider State | Pact-Consumer-Tests **und** MSW |
| **Pact** | Verhaltensvertrag: Provider States, Semantik, Fehler, Berechtigungen | Broker, Provider-Verifikation |
| **Pact-Datei (JSON)** | reines Artefakt zum Veröffentlichen | **keine** Tests |

Damit ist die Trennung erreicht: Pact-Dateien sind keine Datenquelle mehr. Pact und alle anderen Tests teilen sich nur noch die Builder und den Szenario-Katalog, beide sind TypeScript und vom Schema typisiert.

---

## 3. Bewertung der eingebrachten Vorschläge

| Vorschlag | Bewertung | Anmerkung |
|---|---|---|
| `graphql-codegen-typescript-mock-data` als Standard für Builder | ✅ übernehmen | Aktiv gepflegt. Gefunden habe ich Version 5.1.x; die Angabe „5.2“ konnte ich nicht bestätigen → aktuelle Version im Audit prüfen. |
| „Standardwerte sind fest, zwei `aUser()` haben dieselbe `id`“ | ✅ für den Standardmodus | Das Plugin hat die Option `dynamicValues: true`: Werte entstehen dann beim Aufruf, deterministisch über `seedMocks(seed)`. Empfehlung trotzdem: Standardmodus (statisch) + explizite IDs über `listOf`. Das ist lesbarer, und Assertions können sich auf konkrete Werte beziehen. |
| `listOf`-Helper | ✅ übernehmen | Typ der `id` an das Schema anpassen (`ID`-Scalar ist meist `string`). |
| Fishery als Aufsatz | ✅ später | Erst wenn sich dieselben Overrides (Admin, inaktiv …) in mehreren Tests wiederholen. Felder kommen weiter aus `aUser()`. |
| urql hat kein eigenes Mock-Daten-Tool | ✅ korrekt | |
| Gemockter urql-Client (`executeQuery` + `fromValue`/`never` aus wonka) | ⚠️ technisch korrekt, **für diesen Plan nicht als Standard** | (1) Die Beispiele sind React, das Repo ist Vue (`@urql/vue`). (2) Exchanges, Graphcache, Auth und `requestPolicy` laufen nicht mit. (3) `expect(client.executeQuery).toHaveBeenCalledWith(…)` prüft einen internen Aufruf. Das widerspricht der Regel aus `PLAN.md` Anhang A: Seiteneffekte am Rand prüfen. **Standard ist MSW mit echtem Client.** Der Mock-Client ist höchstens eine dokumentierte Ausnahme. |
| MSW mit echtem Client und Exchanges | ✅ Standard für alle Tests mit API-Bezug | Damit gibt es *eine* Mock-Schicht für Vitest, Storybook und Playwright. |
| MSW 3: `graphql` aus `msw/graphql`, Handler über `graphql.link(url)` | ✅ | MSW 3 ist erschienen (laut Release Notes Nov. 2026, ESM-only). `graphql.link(url)` gibt es schon in MSW 2 → in jedem Fall nutzen, weil es Handler an den Endpunkt bindet. Ob auf v3 migriert wird, ist ein Entscheidungspunkt. |
| Graphcache: eindeutige IDs + `addTypename: true` | ✅ übernehmen | Zusätzlich: Typen ohne `id` brauchen `keys` in der Graphcache-Konfiguration, sonst gleiche Probleme. Und: Graphcache-Zustand ist modul-globaler Zustand → **pro Test ein frischer Client** (siehe 5.2). |
| Pact-Beispiel aus `aUser(…)` + `like()` | ✅ Richtung stimmt | Verfeinert über den Szenario-Katalog (Schritt 3/4), damit Pact und MSW nicht auseinanderlaufen. |

**Neu, aus der Pact-Doku:** pact-js unterstützt GraphQL mit `PactV4` über `addGraphQLInteraction()` mit `withOperation`, `withQuery`, `withVariables`. Pact parst den Query-Text **nicht**, er muss exakt dem entsprechen, was der Client sendet. Daraus folgt eine wichtige Falle (siehe Schritt 4).

---

## 4. Audit-Ergänzungen (zu `PLAN.md` Abschnitt 3 C)

### GraphQL und urql
- [ ] Nur GraphQL oder auch REST? Version von `@urql/vue`/`@urql/core`.
- [ ] Welche Exchanges (Graphcache oder Document-Cache, Auth, Retry, Persisted Queries)?
- [ ] **Wie wird der Client erzeugt?** Modul-globales Singleton oder Factory (`createAppClient()`)? Singleton → Risiko für Test-Isolation, Umbau auf Factory ist Voraussetzung.
- [ ] Fehlerkonventionen des Backends: GraphQL-Errors mit `extensions.code` (`FORBIDDEN`, `UNAUTHENTICATED`, `BAD_USER_INPUT` …) und/oder Fehler als Union im Payload (`… on ValidationError`)? Wie behandelt das FE beide?

### Codegen
- [ ] Konfiguration: `client-preset` oder einzelne Plugins (`typescript-operations`, `typescript-vue-urql`)? Fragment Masking?
- [ ] Woher kommt das Schema (Datei im Repo, Introspection-URL, Schema-Registry)? Läuft Codegen in Hook/CI und wird geprüft, dass der Output aktuell ist?
- [ ] Ist `graphql-codegen-typescript-mock-data` schon im Einsatz? Eigene Scalars (`DateTime`, `JSON`, `Money` …) und wie sie in Tests aussehen sollen.
- [ ] Werden die Operationen gegen das **deployte** Backend-Schema validiert (z. B. `graphql-inspector validate`, Schema-Registry-Check)?

### Pact
- [ ] Welche pact-js-API: `PactV4` mit `addGraphQLInteraction()` oder ältere `GraphQLInteraction`?
- [ ] **Nutzen die Consumer-Tests den echten Client und das echte Document**, oder handgeschriebene Query-Strings / direkten `fetch`? Handgeschrieben → der Vertrag beschreibt nicht, was die App wirklich sendet.
- [ ] Matcher im Einsatz (`like`, `eachLike`, `regex`, `datetime`) oder exakte Werte?
- [ ] Liste der Provider States, Namenskonvention, Parameter.
- [ ] Broker, Veröffentlichung mit Branch/Commit, `can-i-deploy`, `record-deployment`, Webhook zur Provider-Verifikation, Pending/WIP Pacts auf Provider-Seite.

### Heutige Mock-Daten
- [ ] Wie arbeitet der Generator Pact → Mock-Daten (Script, Output, eingecheckt)?
- [ ] **Wer importiert die generierten Daten?** Liste nach Testart: Logik-Unit-Test / Komponenten-Test / Seitentest / Story / sonstige. Diese Liste ist die Grundlage für die Migration in Schritt 6.
- [ ] Gibt es Tests mit `vi.mock('@urql/vue')`, gemocktem `useQuery` oder gemocktem Client?

---

## 5. Bausteine

### 5.1 Builder aus dem Schema

Codegen um das Mock-Plugin erweitern (Ausgabepfad nach Repo-Konvention, Optionen an die vorhandene Typen-Konfiguration anpassen):

```yaml
# codegen.ts / codegen.yml (Ausschnitt)
generates:
  src/gql/mocks.ts:
    plugins:
      - graphql-codegen-typescript-mock-data:
          typesFile: './graphql.ts'          # an das vorhandene Typen-Output anpassen
          addTypename: true                  # nötig für Graphcache
          terminateCircularRelationships: true
          scalars:
            DateTime: '2026-01-15T10:00:00.000Z'   # feste Werte, deterministisch
```

- Statischer Modus (Standard) + `listOf` für Listen. `dynamicValues` nur, wenn es einen konkreten Grund gibt, dann immer mit `seedMocks()` im Test-Setup.
- Generierter Output wird wie der übrige Codegen-Output behandelt (eingecheckt oder generiert, wie heute üblich); ein `check:codegen` prüft, dass er aktuell ist.

```ts
// test/list.ts
export function listOf<T extends { id: string }>(
  build: (overrides?: Partial<T>) => T,
  count: number,
  overrides: (i: number) => Partial<T> = () => ({}),
): T[] {
  return Array.from({ length: count }, (_, i) =>
    build({ id: `id-${i + 1}`, ...overrides(i) } as Partial<T>),
  )
}
```

Fishery erst einführen, wenn sich Overrides wiederholen (`userFactory.admin().buildList(3)`), mit `aUser()` als Basis.

### 5.2 Echter urql-Client, frisch pro Test

```ts
// src/graphql/client.ts (Factory statt Singleton; die App nutzt sie ebenfalls)
export function createAppClient(options: { url: string }) { /* dieselben Exchanges wie in Produktion */ }
```

```ts
// test/render.ts (Ausschnitt aus renderWithApp)
import urql from '@urql/vue'
import { createAppClient } from '@/graphql/client'

const client = createAppClient({ url: TEST_GRAPHQL_URL })   // pro Test neu → kein Cache-Leck
render(component, { global: { plugins: [router, i18n, [urql, client]] } })
```

Dasselbe gilt in Storybook: Der Decorator erzeugt pro Story einen frischen Client.

### 5.3 Szenario-Katalog

Ein Szenario beschreibt *einmal*, wie eine Operation in einem Zustand antwortet. Der Schlüssel ist der Provider-State-Name, abgestimmt mit dem Backend.

```ts
// test/scenarios/users.ts
import { UsersDocument } from '@/gql/graphql'
import { aUser } from '@/gql/mocks'
import { listOf } from '@/test/list'
import { defineScenarios } from '@/test/scenarios/define'

export const users = defineScenarios(UsersDocument, {
  'active users exist': {
    variables: { filter: { status: 'ACTIVE' } },
    result: { data: { users: listOf(aUser, 3, () => ({ status: 'ACTIVE' })) } },
    pact: { exact: ['users[].status'] },          // Werte, nach denen die UI verzweigt
  },
  'no users': {
    variables: { filter: { status: 'ACTIVE' } },
    result: { data: { users: [] } },
  },
  'user lacks permission': {
    variables: { filter: { status: 'ACTIVE' } },
    result: { data: null, errors: [{ message: 'Forbidden', extensions: { code: 'FORBIDDEN' } }] },
  },
  // Darstellungsvariante: nur MSW, geht nicht in den Vertrag
  'many users': {
    contract: false,
    variables: { filter: { status: 'ACTIVE' } },
    result: { data: { users: listOf(aUser, 100) } },
  },
})
```

Regeln:
- `defineScenarios` typisiert `variables` und `result` über das Document (`VariablesOf`/`ResultOf` aus `@graphql-typed-document-node/core`). Schemaänderungen fallen so beim Typecheck auf.
- **Vertrags-Szenarien** (Standard) gehen in Pact *und* MSW. **Darstellungsvarianten** (`contract: false`) gehen nur in MSW: viele Zeilen, lange Texte, Sonderzeichen.
- Tests dürfen Szenario-Daten überschreiben (z. B. andere Namen), aber nicht die Form: Overrides sind typisiert.
- Pro Seite müssen die Pflichtzustände aus `PLAN.md` Phase 5 als Szenarien existieren. Für GraphQL heißt das: leer, GraphQL-Fehler, Netzwerkfehler (nur MSW), `FORBIDDEN`, Validierungsfehler (Error-Code oder Payload-Union, je nach Backend-Konvention).

### 5.4 Pact-Consumer-Tests aus dem Katalog

Für jedes Vertrags-Szenario eine Interaktion. Der Test schickt die Operation über den **echten Client** an den Pact-Mock-Server und prüft das Ergebnis.

```ts
// src/graphql/users.pact.test.ts (Skizze, API an die pact-js-Version anpassen)
import { PactV4 } from '@pact-foundation/pact'
import { print } from 'graphql'
import { formatDocument } from '@urql/core'
import { UsersDocument } from '@/gql/graphql'
import { users } from '@/test/scenarios/users'
import { toPactBody, contractScenarios } from '@/test/scenarios/pact'
import { createAppClient } from '@/graphql/client'

const pact = new PactV4({ consumer: 'backoffice-fe', provider: 'backoffice-api' })

describe.each(contractScenarios(users))('Users: $state', ({ state, variables, result, pact: opts }) => {
  it('erfüllt den Vertrag', () =>
    pact
      .addGraphQLInteraction()
      .given(state)
      .uponReceiving(`Users query, ${state}`)
      .withOperation('Users')
      .withQuery(print(formatDocument(UsersDocument)))   // exakt das, was der Client sendet
      .withVariables(variables)
      .willRespondWith(200, (b) => b.jsonBody(toPactBody(result, opts)))
      .executeTest(async (server) => {
        const client = createAppClient({ url: `${server.url}/graphql` })
        const res = await client.query(UsersDocument, variables).toPromise()
        expect(res.data ?? null).toEqual(result.data ?? null)
      }))
})
```

Fallen, die der Agent prüfen muss:
- **Query-Text:** urql fügt über `formatDocument` `__typename` in das Document ein, bevor es gesendet wird. Pact vergleicht den Query-Text exakt. Deshalb `print(formatDocument(Document))` statt `print(Document)`. Mit Persisted Queries (APQ) wird statt des Textes ein Hash gesendet → APQ im Contract-Test abschalten. Im Zweifel den tatsächlich gesendeten Request einmal mitschneiden und vergleichen.
- **Matcher:** `toPactBody` legt standardmäßig `like()` über Werte und `eachLike()` über Listen (Mindestlänge 1). Exakt bleiben nur Werte, die in `pact.exact` stehen, also Werte, nach denen die UI verzweigt (Status-Enums, Fehlercodes). Sonst wird der Vertrag zu streng und bricht bei harmlosen Backend-Änderungen.
- **Fehler-Szenarien** nur in den Vertrag aufnehmen, wenn das FE sie unterschiedlich behandelt (Pact-Empfehlung). Netzwerkfehler gehören nie in den Vertrag.

### 5.5 MSW-Handler aus dem Katalog

```ts
// test/msw/scenarios.ts (Skizze)
import { graphql, HttpResponse } from 'msw'          // MSW 3: aus 'msw/graphql'
const api = graphql.link(TEST_GRAPHQL_URL)

export function useScenario<D>(set: ScenarioSet<D>, state: string, override?: DeepPartial<ResultOf<D>>) {
  const s = set.get(state, override)
  const on = set.kind === 'mutation' ? api.mutation : api.query   // graphql.operation() würde jede Operation abfangen
  server.use(
    on(set.document, ({ variables }) => {
      assertVariables(variables, s.variables)          // strikt: falsche Variablen = Test rot
      recordOperation(set.document, variables)
      return HttpResponse.json(s.result)
    }),
  )
}
```

- `onUnhandledRequest: 'error'` bleibt (`PLAN.md` 1.4). Eine Operation ohne Szenario lässt den Test scheitern.
- **Variablen strikt prüfen**, statt `executeQuery`-Aufrufe zu spionieren. Der Test aus dem eingebrachten Beispiel („Filter wird als Variable mitgeschickt“) wird so zur Prüfung am Rand: Entweder das Szenario passt nur auf die erwarteten Variablen, oder der Test liest `recordedOperations()` aus.
- Ladezustand: Handler mit `await delay('infinite')`. Netzwerkfehler: `HttpResponse.error()`.
- Storybook nutzt dieselben Handler über `msw-storybook-addon`, Playwright über den Test-Build (`PLAN.md` Phase 5).

---

## 6. Umsetzung in Schritten (je ein PR)

1. **Audit-Ergänzung** (Abschnitt 4) in den Audit-Report aufnehmen.
2. **Client-Factory:** `createAppClient()` einführen, falls heute ein Singleton existiert. Die App nutzt die Factory ebenfalls. Kein Verhaltensunterschied.
3. **Builder:** Mock-Plugin in Codegen, `listOf`, feste Scalars, `check:codegen` in Script/Hook.
4. **Szenario-Katalog + MSW:** `defineScenarios`, `useScenario`, `renderWithApp` mit echtem Client. Pilot an einer Seite mit Liste und einer mit Formular (Mutation).
5. **Pact aus dem Katalog:** Consumer-Tests der Pilot-Operationen auf den Katalog umstellen (`addGraphQLInteraction`, echter Client, `formatDocument`). Ergebnis im Broker gegen die Provider-Verifikation laufen lassen. **Erst wenn sie grün ist, weiter.**
6. **Migration der Tests**, ordnerweise anhand der Import-Liste aus dem Audit:

   | Heute | Ziel |
   |---|---|
   | Logik-Unit-Test importiert Pact-Mock-Daten | Builder (`aUser`, `listOf`) oder schlichte Objekte |
   | Komponenten-/Seitentest importiert Pact-Mock-Daten oder übergibt sie als Props an eine Seite | `useScenario(...)` + `renderWithApp` |
   | Test mit `vi.mock('@urql/vue')`, gemocktem `useQuery` oder Mock-Client | `useScenario(...)`, echter Client |
   | Test spioniert `executeQuery`-Aufrufe | Variablen-Prüfung im Szenario oder `recordedOperations()` |
   | Consumer-Test mit handgeschriebenem Query-String | Katalog-basierter Pact-Test (5.4) |

7. **Alten Generator entfernen** (Pact → Mock-Daten), sobald nichts mehr importiert. `check:mocks` aus `PLAN.md` entfällt, `check:codegen` übernimmt.
8. **Lint-Grenzen** (in die Blöcke aus `PLAN.md` 1.1 einhängen):
   - Pact-Dateien (`pacts/**/*.json`) darf kein Test importieren.
   - `@pact-foundation/pact` nur in `*.pact.test.ts`.
   - `test/scenarios/**` nicht in Logik-Unit-Tests (die nutzen Builder direkt).
   - `vi.mock` auf `@urql/*` verboten; der Mock-Client ist nur als gelistete Ausnahme erlaubt.
9. **CI:** Codegen aktuell → Typecheck → Operationen gegen Backend-Schema validieren → Unit/Komponenten → Pact-Consumer + Veröffentlichung mit Branch/Commit → `can-i-deploy` vor jedem Deploy → `record-deployment` danach.

---

## 7. Wer nutzt welche Daten (Kurzfassung für die Agent-Doku)

| Testart | Daten | Netzwerk |
|---|---|---|
| Logik-Unit-Test | Builder / `listOf` / schlichte Objekte | keins |
| Composable mit `useQuery` | Szenario | MSW, echter Client |
| Library-Komponente / Library-Story | Props / `args` | keins |
| Feature-Komponente, Seite | Szenario (+ typisierte Overrides) | MSW, echter Client (frisch pro Test) |
| Feature-Story | Szenario | `msw-storybook-addon` |
| Playwright | Szenario | MSW im Test-Build |
| Pact-Consumer-Test | Vertrags-Szenario + Matcher | Pact-Mock-Server, echter Client |

Regeln für Anhang A in `PLAN.md`:
- Testdaten kommen immer aus Codegen-Buildern, nie aus Pact-Dateien und nie als große handgeschriebene Objektliterale.
- Neue API-Zustände entstehen als Szenario im Katalog. Vertrags-Szenarien landen automatisch im Pact, Darstellungsvarianten nur in MSW.
- Netzwerk wird nur über `useScenario` gemockt, mit echtem urql-Client.

---

## 8. Entscheidungspunkte für den Menschen

1. **Rolle von Pact neben dem Schema:** Pact für alle Operationen oder nur für solche mit fachlich relevanten Zuständen (Filter, Mutationen, Berechtigungen)? Empfehlung: Schema-Validierung für alle Operationen, Pact gezielt für Verhalten.
2. **Provider-State-Namen:** gemeinsame Konvention mit dem Backend-Team (sie werden zu Schlüsseln im Katalog).
3. **MSW 2 oder 3:** Migration auf v3 (ESM-only, `msw/graphql`) jetzt oder später.
4. **Statische oder dynamische Builder-Werte:** Empfehlung statisch + `listOf`.
5. **Fishery:** jetzt oder erst bei Bedarf. Empfehlung: bei Bedarf.
6. **Pact-Dateien im Repo:** weiter einchecken oder nur noch zum Broker veröffentlichen (dann `.gitignore`)?

---

## 9. Definition of Done

- Kein Test importiert mehr Pact-Dateien oder daraus generierte Daten; der alte Generator ist entfernt.
- Alle Testdaten stammen aus Codegen-Buildern; `check:codegen` läuft in Hook und CI.
- Szenario-Katalog deckt die Pflichtzustände aller migrierten Seiten ab.
- Pact-Consumer-Tests laufen über den echten Client mit dem tatsächlich gesendeten Query-Text und werden vom Provider verifiziert; `can-i-deploy` blockiert Deploys.
- Lint-Grenzen aus Schritt 8 aktiv.
- Agent-Doku um Abschnitt 7 ergänzt.

---

### Quellen (Stand der Prüfung: Dez. 2026)

- [graphql-codegen-typescript-mock-data, README 5.1.2](https://unpkg.com/graphql-codegen-typescript-mock-data@5.1.2/README.md) (Optionen `dynamicValues`, `addTypename`, `seedMocks`)
- [Pact JS: GraphQL](https://docs.pact.io/implementation_guides/javascript/docs/graphql) (`addGraphQLInteraction`, PactV4)
- [Pact-js Issue zum exakten Query-Matching](https://www.github.com/pact-foundation/pact-js/issues/1167)
- [MSW v3.0.0 Release](https://newreleases.io/project/github/mswjs/msw/release/v3.0.0), [InfoQ zu MSW v3](https://infoq.com/news/2026/11/mock-service-worker-v3)
