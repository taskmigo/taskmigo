# Taskmigo E2E

`e2e/` is one Node/TypeScript package. Reusable automation lives under `sdk/`; Playwright specs and scenario support live under `tests/`.

Tests import only the public SDK boundary:

```ts
import { expect, test } from "#/sdk";
```

The suite covers browser authentication, browser API BFF behavior, and deployment-level performance regressions. Select tests by file path or scenario title. No tags are assigned to the current scenarios.

## Project structure

Organize functional specs as `tests/<feature>/<scenario-group>.e2e.spec.ts`, using descriptive full Feature and group names in lowercase kebab case. Each folder owns one Feature; its files group related scenarios. Feature identity comes from the folder, not from repeated describe titles. Cross-cutting browser API infrastructure belongs to `infrastructure/`; performance and visual suites retain their existing boundaries. Do not group product tests under implementation boundaries such as BFF or add empty placeholder specs.

```text
e2e/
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
  visual/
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
Native tags remain available for justified execution selection, not scenario classification; prefer file paths and scenario titles. Performance and visual tests retain their specialized conventions.

| Native Playwright mechanism    | Responsibility                                                             |
| ------------------------------ | -------------------------------------------------------------------------- |
| `tests/<feature>/`             | Feature organization                                                       |
| `<scenario-group>.e2e.spec.ts` | Related scenario group                                                     |
| `test.describe()`              | Behavior grouping and scoped fixtures                                      |
| `test()`                       | Scenario                                                                   |
| `test.step()`                  | Given/When/Then behavior                                                   |
| `tag`                          | Optional execution selection when path or title filters are insufficient   |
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

## SDK

`taskmigo` is the application in one tab of a browser. A spec needs only these parts of it:

| Part                                          | Use it to                                                                               |
| --------------------------------------------- | --------------------------------------------------------------------------------------- |
| `taskmigo.seed`                               | Create the Fields, Types, Tickets and Users that a scenario needs, in one line each     |
| `taskmigo.api.get`, `post`, `patch`, `delete` | Call the API and get the data. The call fails when the server refuses the request       |
| `taskmigo.api.send`                           | Get any answer, for a request that the server should refuse                             |
| `taskmigo.web`                                | Use the pages of the workspace and sign in                                              |
| `taskmigo.web.answerTo`                       | Act on a page and get the API answer that the action causes, with the body that it sent |
| `taskmigo.openTab`, `openBrowser`             | Open a second tab with the same login, or the browser of another person                 |
| `accepted`, `refusal`                         | Read the data of an answer, or compare an answer with a refusal                         |
| `uniqueKey`                                   | Name data that no other scenario uses                                                   |

```ts
const type = await seed.ticketType();
const { id } = await seed.ticket(type, { title });
const rejected = await api.send("PATCH", `tickets/${id}`, { data: { status: "" } });
expect(rejected).toMatchObject(refusal(400));
```

Write every spec the same way:

- Prepare data with `seed`, unless the scenario is about creating it on a page. State only the values that matter to the scenario.
- Name API paths relative to `/api/bff/v0/`, such as `tickets/${id}`. Do not build addresses, headers or response envelopes in a spec.
- Take types such as `Ticket` from `#/sdk`. Orval generates them from the committed `openapi.yaml` into `generated/`, which Git ignores. `pnpm run typecheck` refreshes them.
- Put the locators and actions of a page in a page object under `sdk/web/pages/` when several specs use that page. Keep a page that one spec uses in that spec.
- Import files of this package with `#/` instead of `../`, and with their real extension, for example `#/sdk/config.ts`. Keep `./` for files in the same folder or below it. A spec imports only `#/sdk`.
- Keep assertions about the product in the spec, so that a reader sees what a scenario proves. The SDK asserts only what every scenario takes for granted, such as a successful call.
- A scenario may take 90 seconds. Set a longer limit only where the scenario waits for something slow, such as a restart.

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

`taskmigo.web.signIn()` performs the real browser OAuth Authorization Code + PKCE flow. `taskmigo.signIn()` performs it once for each worker and gives that login to every later scenario of the worker, which shortens the suite. It opens no page. If the login has ended, it signs in again, so no scenario depends on an earlier one.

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

All scenarios run in parallel on two workers, also those of one file. Create unique data for every scenario, and assert on that data rather than on totals. Never rely on the order of scenarios.

When a scenario shares something that it cannot create for itself, declare a [Playwright lock](https://playwright.dev/docs/test-parallel#test-locks):

- `lock: "<resource>"` keeps scenarios that name the same resource apart. All others continue.
- `lock: "-exclusive-"` runs the scenario alone. Use it only when any other scenario would interfere: measuring time, counting everything in the system, depending on the registered fields to stay the same, or stopping a pod or Redis.

A lock prevents overlap but does not define an order. A scenario must therefore restore what it changed, also when it fails.

## Reports and test stability

CI runs the suite against two pods of each application, and also against one pod when [the deployment or the Redis connection changes](../docs/runbooks/ci/README.md#what-a-run-verifies) and on `next`. The first environment divides the suite into parts with their own deployment: a new folder under `tests/` belongs to `scenarios`, and only `tests/performance` and `tests/resilience` to `isolated` (see [scenario-parts.ts](scenario-parts.ts)). For each environment it merges the parts into one report, updates one E2E pull request comment with a compact Feature table from native Playwright JSON results and publishes an E2E commit status with counts and a workflow link. No E2E job summary is generated. Download the native HTML report artifact for BDD steps, requirement annotations, retry attempts, screenshots and traces. The Markdown adapter consumes native outcomes without reclassifying test results. Deployment or convention validation failures prevent a successful E2E status even when browser scenarios pass.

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
