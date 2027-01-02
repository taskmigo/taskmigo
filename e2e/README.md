# Taskmigo E2E

`e2e/` is one Node/TypeScript package. Reusable automation lives under `sdk/`, the data that scenarios work with under `fixtures/`, and Playwright specs under `tests/`.

Tests import only the public SDK boundary and the data fixtures:

```ts
import { expect, test } from "#/sdk";
import { repairs } from "#/fixtures/tickets.ts";
```

The suite covers browser authentication, browser API BFF behavior, and deployment-level performance regressions. Select tests by file path, scenario title or [feature tag](../docs/engineering/standards/test-layers.md#run-the-tests-of-a-feature-first). `@smoke` marks the [smoke set](#smoke-set).

## Project structure

Organize functional specs as `tests/<feature>/<scenario-group>.e2e.spec.ts`, using descriptive full Feature and group names in lowercase kebab case. Each folder owns one Feature; its files group related scenarios. Feature identity comes from the folder, not from repeated describe titles. Cross-cutting browser API infrastructure belongs to `infrastructure/`; performance and visual suites retain their existing boundaries. Do not group product tests under implementation boundaries such as BFF or add empty placeholder specs.

```text
e2e/
  fixtures/
    people.ts
    tickets.ts
  sdk/
    web/
      pages/
  reporting/
  tests/
    authentication/
      sign-in.e2e.spec.ts
      session.e2e.spec.ts
    ticket/
      creation-and-editing.e2e.spec.ts
    ticket-type/
      lifecycle.e2e.spec.ts
    infrastructure/
      browser-api.e2e.spec.ts
    performance/
      user-list.e2e.spec.ts
    resilience/
      session-renewal.e2e.spec.ts
```

Use native Playwright selection rather than adding package scripts per capability, Feature or tag.

## Functional scenarios

Every deployed functional test uses folder-owned Features, native Playwright scenario groups and BDD-style steps; no Gherkin or additional runner is needed. Use the
[E2E test writer skill](../.agents/skills/e2e-test-writer/SKILL.md) for authoring and review.

```ts
test.describe("Browser session", () => {
  test(
    "Authenticated session survives a page reload",
    { annotation: { type: "requirement", description: "AUTHENTICATION-FR-0001" } },
    async ({ taskmigo }) => {
      const username = await test.step("Given an authenticated user", async () => taskmigo.web.signIn());

      await test.step("When the user reloads the page", async () => {
        await taskmigo.web.account.reload();
      });

      await test.step("Then the user remains authenticated", async () => {
        await taskmigo.web.account.expectSignedIn(username);
      });
    },
  );
});
```

Each functional scenario belongs to one Feature folder and a named native `test.describe()` behavior group, without a `Feature:` prefix. It uses Given/When/Then
steps, including protocol and security checks. Use native `requirement` annotations (one active Product Specification ID
per annotation) when verifying product intent; use an AC only when the scenario actually proves it. A scenario without a
Product Specification mapping may verify an engineering contract; do not invent IDs or omit applicable product mappings.
Native tags select what to run: every `test.describe()` or `test()` declares its [features](../docs/engineering/standards/test-layers.md#declare-the-feature), and `@smoke` marks the [smoke set](#smoke-set). Performance tests retain their specialized conventions.

| Native Playwright mechanism    | Responsibility                                                             |
| ------------------------------ | -------------------------------------------------------------------------- |
| `tests/<feature>/`             | Feature organization                                                       |
| `<scenario-group>.e2e.spec.ts` | Related scenario group                                                     |
| `test.describe()`              | Behavior grouping and scoped fixtures                                      |
| `test()`                       | Scenario                                                                   |
| `test.step()`                  | Given/When/Then behavior                                                   |
| `tag`                          | Execution selection: `@feature/<name>` and `@smoke`                        |
| `annotation`                   | Traceability, such as an active `requirement` ID or a `testcase` reference |

Never encode a requirement ID as a tag or replace Feature grouping with tags or annotations. The functional guard rejects
`@business`, `@technical` and requirement-shaped tags. Engineering contract and Definition of Done references should use
traceability metadata once their owning convention exists; no new engineering ID taxonomy is defined here.
The scenario validator checks Feature folder layout, named behavior groups, supplied requirement references and successful
Given/When/Then step sequences through native Playwright reporter hooks. It emits diagnostics only on violations and fails
the run when a convention is violated. Native Playwright reporters own result presentation, including steps, tags,
annotations and execution evidence. Review mapping completeness against the owning specification; passing mapped scenarios
do not establish full requirement coverage.

After installing dependencies, run these checks before the deployed suite:

```bash
node --test reporting/scenario-validator.test.mjs reporting/github-summary.test.mjs
pnpm exec playwright test --list --reporter=./reporting/scenario-validator.mjs
```

## Smoke set

The `@smoke` scenarios show within about a minute that a deployed system works, before anything tests it in depth. A CI job that runs them does so first, runs its other scenarios only when they pass, and does not repeat them. The `isolated` part of Production is a job of its own that runs at the same time.

```bash
pnpm test --grep @smoke          # first
pnpm test --grep-invert @smoke   # then the rest
```

| The system works when                                             | Case                     | Scenario in                               |
| ----------------------------------------------------------------- | ------------------------ | ----------------------------------------- |
| a person signs in and reaches the page that was asked for         | `WORKSPACE-TC-0001`      | `authentication/sign-in.e2e.spec.ts`      |
| a visitor without a session gets no workspace page                | `WORKSPACE-TC-0005`      | `authentication/sign-in.e2e.spec.ts`      |
| the BFF forwards a change from the application, and no other site | `WORKSPACE-TC-0015`      | `infrastructure/browser-api.e2e.spec.ts`  |
| a Ticket goes from the screen to the database and back            | `TICKET-SCREENS-TC-0010` | `ticket/creation-and-editing.e2e.spec.ts` |
| access that was taken away is refused                             | `WORKSPACE-TC-0228`      | `organization/instance-scope.e2e.spec.ts` |

The set does not exercise the Worker, whose jobs run on a schedule.

The set is the end-to-end [test cases](../testing/cases/README.md) marked `@smoke`. Quality Control marks them, and each is proved by a scenario that carries the same tag. The `Traceability` job rejects a difference between the two.

Keep the set current. It changes in the same pull request as the behavior, and [independent Quality Control](../docs/engineering/standards/independent-quality-control.md) checks it for every change that it reviews.

- **Add** a scenario only when the system would be unusable or unsafe without what it proves, and no smoke scenario fails when that breaks.
- **Replace** a scenario when another one proves the same in less time, or when its journey is no longer a main one. Never drop a row of the table without a successor.
- **Tag an existing scenario and its case.** Do not write a second copy of a scenario for the set. A scenario without a catalogue case needs one from Quality Control first.
- **Keep it fast and calm:** at most 8 scenarios and about a minute together, each well under 30 seconds. No scenario that measures time, stops a pod or Redis, needs an `-exclusive-` lock, or depends on data of another scenario. The scenario validator enforces the count and keeps out `performance` and `resilience`.
- **Fix a broken or flaky smoke scenario at once.** Removing its tag to get a green run is not a fix.

## SDK

`taskmigo` is the application in one tab of a browser. A spec needs only these parts of it:

| Part                                          | Use it to                                                                               |
| --------------------------------------------- | --------------------------------------------------------------------------------------- |
| `taskmigo.data`                               | Store a data fixture, or get its values. See [data fixtures](#data-fixtures)            |
| `taskmigo.api.get`, `post`, `patch`, `delete` | Call the API and get the data. The call fails when the server refuses the request       |
| `taskmigo.api.send`                           | Get any answer, for a request that the server should refuse                             |
| `taskmigo.web`                                | Use the pages of the workspace and sign in                                              |
| `taskmigo.web.answerTo`                       | Act on a page and get the API answer that the action causes, with the body that it sent |
| `taskmigo.openTab`, `openBrowser`             | Open a second tab with the same login, or the browser of another person                 |
| `accepted`, `refusal`                         | Read the data of an answer, or compare an answer with a refusal                         |
| `unknownId`                                   | Refer to something that does not exist                                                  |

```ts
const { tickets } = await data.load(repairs);
const { id } = tickets.projector;
const rejected = await api.send("PATCH", `tickets/${id}`, { data: { status: "" } });
expect(rejected).toMatchObject(refusal(400));
```

Write every spec the same way:

- Take the data of a scenario from a data fixture, and load it unless the scenario is about creating it. Do not generate random values in a spec, except a password.
- Name API paths relative to `/api/bff/v0/`, such as `tickets/${id}`. Do not build addresses, headers or response envelopes in a spec.
- Take types such as `Ticket` from `#/sdk`. Orval generates them from the committed `openapi.yaml` into `generated/`, which Git ignores. `pnpm run typecheck` refreshes them.
- Put the locators and actions of a page in a page object under `sdk/web/pages/` when several specs use that page. Keep a page that one spec uses in that spec.
- Import files of this package with `#/` instead of `../`, and with their real extension, for example `#/sdk/config.ts`. Keep `./` for files in the same folder or below it. A spec imports values only from `#/sdk` and `#/fixtures/`, and may import types from `@playwright/test`.
- Keep assertions about the product in the spec, so that a reader sees what a scenario proves. The SDK asserts only what every scenario takes for granted, such as a successful call.
- A scenario may take 90 seconds. Set a longer limit only where the scenario waits for something slow, such as a restart.

## Data fixtures

A data fixture is a named set of fixed, readable values in `fixtures/`: Fields, a Type, Tickets, Users and Groups. Each value has a name, and TypeScript checks these names in the fixture and in the spec.

```ts
export const riskAssessment = defineFixture({
  fields: { risk: { label: "Risk score", dataType: "NUMBER" } },
  type: { name: "Risk assessment", fields: { risk: { required: true, constraints: { minimum: 0, maximum: 10 } } } },
  tickets: { warehouse: { title: "Assess the warehouse", customFields: { risk: 0 } } },
});
```

- `data.load(riskAssessment)` makes the database hold the fixture and returns it by name, such as `tickets.warehouse.id`. It is idempotent: it finds what an earlier scenario or run stored, gives Tickets, Users and Groups the values of the fixture again, and creates only what is missing. Use it by default.
- `data.create(riskAssessment)` stores a new copy, which stays in the database. Use it only for a scenario that does what the server cannot take back, such as archiving a Field, deleting a User or giving one a password or access, or that needs the newest Tickets of a list.
- `data.values(riskAssessment)` returns the values of a new copy and stores nothing. Use it when creating them is what the scenario tests.
- All scenarios share one database, so the SDK ends each title, name, key, code and username with a short code. `load` uses the code of the worker, `data.workerCode`, for example `Assess the warehouse w01`. A worker runs one scenario at a time, so no other scenario uses this copy meanwhile. `create` and `values` use `data.scenarioCode`, a random code of the scenario. Do not run the suite twice at the same time against one database.

A loaded copy also has what earlier runs added to it. Search for the titles of the scenario rather than expecting the only Tickets of a Type, and compare a Template version with the one before rather than with a number. The server cannot take back a change to a Field or to the Fields of a Type, so `load` fails when a stored one differs from the fixture. Give a changed definition a new name, use one definition for a name everywhere, and never activate a Template with other Fields on a loaded Type.

Reuse a fixture when its values fit. Otherwise add one to `people.ts` or `tickets.ts`, with values that a reader understands. Keep a fixture in its spec when that spec generates it, such as a hundred Users, or when `load` cannot store it. Something that a scenario creates later, as part of what it proves, stays in the spec.

## Playwright owns transport and lifecycle

- `test` extends Playwright with one `taskmigo` fixture.
- `Taskmigo` receives Playwright's existing `Page` and `BrowserContext`.
- Page objects hold native Playwright locators.
- API automation reuses `BrowserContext.request` so it shares the browser cookie jar.
- Browser-authenticated API calls go through the production `/api/bff/**` route. The BFF validates the browser session and forwards a Bearer token to the protected Spring API.
- `taskmigo.api` sends the application origin that the BFF requires for changes, unless a scenario names another `origin`.
- Playwright continues to own cookies, tracing, screenshots, video, assertions, fixture lifecycle, retries, and reports.

The SDK does not implement its own HTTP engine, cookie store, locator abstraction, assertion library, or test lifecycle.

## Authentication

`taskmigo.web.signIn()` performs the real browser OAuth Authorization Code + PKCE flow. It opens the overview and signs in as the System User, unless `to` and `credentials` say otherwise. `taskmigo.signIn()` performs it once for each worker and gives that login to every later scenario of the worker, which shortens the suite. It opens no page. If the login has ended, it signs in again, so no scenario depends on an earlier one.

Use `taskmigo.web.signIn()` when the scenario is about signing in, signing out, renewal or losing a session, and `taskmigo.signIn()` for everything else.

After login, SDK API calls reuse the authenticated BrowserContext and traverse the same BFF boundary used by browser code. The authorization page object verifies the configured authorization-server origin and exact /login route before entering credentials. The deployed login tests cover invalid credentials, password clearing, successful retry of the original OAuth request, and missing or invalid CSRF tokens. The Playwright report includes actual authorization-server login and error screenshots, distinct from frontend-preview candidates.

## Environment

- `E2E_BASE_URL`: browser-visible Taskmigo client origin.
- `E2E_AUTH_ORIGIN`: browser-visible authorization-server origin.
- `E2E_USERNAME`: interactive username.
- `E2E_PASSWORD`: interactive password.
- `E2E_PART`: `scenarios` or `isolated`, to run one part of the suite as CI does. Without it the whole suite runs.
- `E2E_KUBE_CONTEXT` and `E2E_KUBE_NAMESPACE`: the cluster that the resilience scenarios may disturb. Without them those scenarios are skipped locally and fail in CI. `E2E_KUBE_RELEASE` names the Helm release, `taskmigo` by default.

GitHub Actions deploys the Kubernetes environment first, resolves the Kind Gateway hostnames and migration credential, and then invokes this suite from `e2e/`.

## Parallel execution and locks

All scenarios run in parallel on two workers, also those of one file. Every scenario loads its own copy of a [data fixture](#data-fixtures). Assert on that data rather than on totals. Never rely on the order of scenarios.

When a scenario shares something that it cannot create for itself, declare a [Playwright lock](https://playwright.dev/docs/test-parallel#test-locks):

- `lock: "<resource>"` keeps scenarios that name the same resource apart. All others continue.
- `lock: "-exclusive-"` runs the scenario alone. Use it only when any other scenario would interfere: measuring time, counting everything in the system, depending on the registered fields to stay the same, or stopping a pod or Redis.

A lock prevents overlap but does not define an order. A scenario must therefore restore what it changed, also when it fails.

## Reports and test stability

CI runs the suite against one pod of each application in a pull request, and [also against two on `next`](../docs/runbooks/ci/README.md#what-a-run-verifies). The second environment divides the suite into parts with their own deployment: a new folder under `tests/` belongs to `scenarios`, and only `tests/performance` and `tests/resilience` to `isolated` (see [scenario-parts.ts](scenario-parts.ts)). For each environment it merges the parts into one report, updates one E2E pull request comment with a compact Feature table from native Playwright JSON results and publishes an E2E commit status with counts and a workflow link. No E2E job summary is generated. Download the native HTML report artifact for BDD steps, requirement annotations, retry attempts, screenshots and traces. The Markdown adapter consumes native outcomes without reclassifying test results. Deployment or convention validation failures prevent a successful E2E status even when browser scenarios pass.

CI allows one retry to diagnose instability and enables native `failOnFlakyTests`. A failed first attempt followed by a successful retry remains flaky and fails CI. Local runs default to zero retries. Preserve independent fixtures and unique test data across attempts; never add retries to hide defects.

To investigate stability without masking failures, repeat the relevant tests against a deployed test environment:

```bash
pnpm test --repeat-each=5 --retries=0
```

## Run

Review and trust the root mise configuration, then enter `e2e/` and install the pinned Node and pnpm tools with `mise install --locked node pnpm`. Activate mise in your shell before running the following commands, or use `mise exec node pnpm --` before each command.

Against an already deployed and reachable environment:

```bash
pnpm install --frozen-lockfile
pnpm run typecheck
pnpm exec playwright install chromium
E2E_BASE_URL=http://taskmigo.example.test \
E2E_AUTH_ORIGIN=http://api.taskmigo.example.test \
E2E_USERNAME=system \
E2E_PASSWORD='replace-me' \
pnpm test
```

Select a subset directly with Playwright from `e2e/`:

```bash
pnpm test tests/authentication/
pnpm test tests/ticket-type/lifecycle.e2e.spec.ts
pnpm test --grep 'Sign-in'
```
