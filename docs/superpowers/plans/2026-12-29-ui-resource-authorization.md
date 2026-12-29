---
type: Architecture
title: "UI resource authorization implementation plan"
description: "Task-by-task plan that implements the approved UI resource authorization design."
tags:
  - architecture
  - authorization
---

# UI Resource Authorization Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** ACL Statements alone decide which pages, sections, fields and actions each User sees, per screen ([#764](https://github.com/taskmigo/taskmigo/issues/764)).

**Architecture:** A Statement gains the scope `ui` with a `target.ui.resource` pattern and is evaluated by the existing decider. A generator collects TSX declarations into a manifest that the web server loads; the client asks `GET /api/v0/ui-access` and renders only what is listed. The API keeps authorizing every call, and the legacy API-probing UI checks are removed.

**Tech Stack:** Java with Spring and JPA (`server/`), PostgreSQL through Flyway, Next.js 16 with React 19 and TanStack Query (`client/`), `oxc-parser` 0.159.0 for the generator, JUnit 5, Vitest and Playwright.

**Spec:** [UI resource authorization design](../specs/2026-12-29-ui-resource-authorization-design.md)

## Global Constraints

- Default deny, Deny wins, an evaluation error denies. A failed or missing decision shows no protected UI.
- A UI Allow never lets a User call an API or read data that was refused before. API responses are unchanged.
- Fixed resource ID: two or more lower-case kebab-case segments joined by dots, at most 255 characters. The last segment of a family member is the Field key, kept as written.
- In a target pattern a whole segment may be `*`: in the middle exactly one segment, at the end one or more. No regular expressions.
- Context is `instance` or `organization`.
- Schema and seeds are edited in place (`V1__schema.sql`); no data migration.
- `server/` work follows the module boundaries that the `*ArchitectureUnitTest` classes enforce; no raw SQL.
- A task that changes the API contract (1, 4 and 6) updates `openapi.yaml` from the CI artifact ([runbook](../../runbooks/ci/openapi.md)).
- UI copy is translated in `client/hosts/web/messages/{en,vi,ja}.json`. New UI follows `DESIGN.md` and `client/AGENTS.md`.
- Every test that proves product intent declares its requirement and Test Case references ([traceability](../../engineering/standards/test-traceability.md)).
- Never accept or rewrite a visual baseline in `docs/design/**`; the maintainer approves them.
- Run verification one command at a time. One changelog fragment for the pull request. One commit per task.

## Review Focus

1. A User who holds a `ui` Statement calls any API: the request is decided exactly as without it, never refused because the Statement has no API target (Task 1).
2. A User switches Organization while decisions of the previous one are cached: nothing of the previous one is shown (Task 5).
3. Two Fields whose keys differ only in case: a Deny on one leaves the other (Task 4).
4. A Deny on an ID that a resource `replaces` still denies the new ID; an Allow on it gives nothing (Task 4).
5. The session ends while decisions are read: the sign-in flow starts, not the "no access" view (Task 5).

## File Structure

| Path                                                      | Responsibility                                                   |
| --------------------------------------------------------- | ---------------------------------------------------------------- |
| `server/modules/authorization/.../authorization/ui/`      | Pattern, resource types, catalog and access APIs, access service |
| `server/apps/web/.../web/api/v0/auth/ui/`                 | Manifest catalog, `ui-access` and `ui-resources` controller      |
| `server/apps/web/src/main/resources/ui/ui-resources.json` | Committed manifest                                               |
| `client/scripts/ui-resources.mjs`                         | Generator and checker                                            |
| `client/hosts/web/ui-resources-retired.json`              | Retired IDs                                                      |
| `client/hosts/web/src/internal/shared/ui-access/`         | Declarations, provider, primitives, generated types              |
| `client/packages/{protocol,kernel}`                       | `uiAccess` contract and module                                   |

---

### Task 0: Independent QC design

Required by `AGENTS.md` before any product code.

**Files:** Modify `testing/cases/access.md`, `testing/cases/tickets.md`, `docs/product/access.md`

- [ ] **Step 1:** Add the requirements to `docs/product/access.md`, using the next free numbers: an FR for UI Statements and their evaluation, an FR for per-screen resources including custom Fields, an FR for managed defaults, a BR "UI visibility never grants API access", a UI requirement for the "no access" view. Rewrite `AUTHORIZATION-UI-0006` so that UI Statements, not API access, decide which pages appear.
- [ ] **Step 2:** Start the `qc` agent with only: mode `design`, issue #764, base `origin/next`, head `HEAD`.
- [ ] **Step 3:** Run `node .github/policy/test-cases.mjs` (expected: passes) and `python .github/policy/knowledge_metadata.py` (expected: `Validated OKF bundle`).
- [ ] **Step 4:** Commit `docs(authorization): specify UI resource authorization and its test cases`.

### Task 1: `ui` Statements in the server

**Files:**

- Create: `.../authorization/ui/UiResourcePattern.java`, `.../authorization/statement/UiInfo.java`
- Modify: `statement/{Scope,TargetInfo,StatementDefinition}.java`, `statement/domain/{Statement,StatementTarget}.java`, `statement/persistence/{StatementEntity,ListStatementsQuerySchema}.java`, `statement/application/{StatementPolicyValidator,DefaultStatementCommandService,DefaultStatementService}.java`, `request/application/service/{StatementArtifactFactory,RequestAuthorizationService,RuntimeStatementPolicyValidator}.java`, `request/application/model/StatementExecutionArtifact.java`, `embeddedlanguage/{AuthorizationEmbeddedLanguageSchemas,AuthorizationCompilationProfile}.java`, `provisioning/application/service/DefaultAuthorizationProvisioningService.java`, `server/modules/database/src/main/resources/db/migration/V1__schema.sql`, `server/apps/web/.../api/v0/auth/authorization/StatementController.java`, `server/apps/migration/.../identityaccess/{IdentityAccessDefinition,IdentityAccessReconciler}.java`
- Test: `UiResourcePatternUnitTest.java`, `RequestAuthorizationServiceUnitTest.java`, the Statement API integration test

**Interfaces — Produces:**

```java
public record UiInfo(String resource) {}
public record TargetInfo(@Nullable ApiInfo api, @Nullable UiInfo ui) {
    public TargetInfo(ApiInfo api);
    public static TargetInfo ofUi(String resource);
    public ApiInfo requiredApi();
    public UiInfo requiredUi();
}
public enum Scope { OBJECT, REQUEST, DELEGATION, UI }            // from("ui") == UI
public final class UiResourcePattern {
    public static UiResourcePattern parse(String value);          // IllegalArgumentException when invalid
    public boolean matches(String resourceId);
    public boolean includes(UiResourcePattern other);
    public boolean overlaps(UiResourcePattern other);
}
// StatementDefinition gains a last component `@Nullable String resource`; existing constructors pass null.
// StatementPolicyValidator gains:
void validateUi(String resource, String policy, Applicability applicability);
```

- [ ] **Step 1: Write the failing tests**

```java
assertThat(parse("tickets.*").matches("tickets.detail.actions.edit")).isTrue();

assertThat(parse("tickets.*").matches("tickets")).isFalse();

assertThat(parse("tickets.*.custom-fields.salary").matches("tickets.filter.custom-fields.salary")).isTrue();

assertThat(parse("tickets.*.custom-fields.salary").matches("tickets.a.b.custom-fields.salary")).isFalse();

assertThat(parse("tickets.detail.custom-fields.Salary").matches("tickets.detail.custom-fields.salary")).isFalse();

assertThat(parse("*").matches("people.page")).isTrue();

assertThatThrownBy(() -> parse("tickets.det*")).isInstanceOf(IllegalArgumentException.class);
```

In `RequestAuthorizationServiceUnitTest`: `aUiStatementDoesNotChangeAnApiDecision`, asserting that a User with an API Allow plus a `ui` Deny `*` is still granted `GET /api/v0/users`. In the API test: creating scope `ui` with `target.ui.resource` returns 201 and lists back; `ui` with `target.api`, or `request` with `target.ui`, returns the validation error.

- [ ] **Step 2:** Run `cd server && ./gradlew --no-daemon :modules:authorization:test` — expected: compilation fails on the missing types.
- [ ] **Step 3: Implement.** `statements.method`/`path` become nullable; add `ui_resource VARCHAR(255)`, extend `ck_statements_scope` with `'UI'` and add `ck_statements_target` (UI rows have only `ui_resource`, others only `method` and `path`). `StatementTarget` becomes a sealed interface with `Api(method, path)` and `Ui(resource)`. `covers(...)` returns false for `UI`; effective `ui` Statements are removed from API evidence, so the ACL log never stores them. UI conditions use `AuthorizationEmbeddedLanguageSchemas.ui()` (`principal` and the Role functions) with the Request compilation profile. The request scope pattern becomes `request|object|delegation|ui`. Until Task 3 provides a catalog, `validateUi` checks only the pattern and the condition.
- [ ] **Step 4:** Run `./gradlew --no-daemon :modules:authorization:test :apps:web:test :apps:migration:test` — expected: PASS.
- [ ] **Step 5:** Commit `feat(authorization): accept Statements that target UI resources`.

### Task 2: Delegation of UI access

**Files:** Modify `delegation/{AccessChange,RoleCondition}.java`; Test `AccessChangeUnitTest.java`

**Interfaces — Consumes:** `UiResourcePattern.includes/overlaps`, `TargetInfo.requiredUi()`.

- [ ] **Step 1: Write the failing tests:** `givingAUiAllowGivesAccess`, `removingAUiDenyBehindAUiAllowGivesAccess`, `removingAUiDenyCoveredByAnotherGivesNothing` (`tickets.*` remains, `tickets.page` goes), `aUiAllowConfersNoApiCall` (`givesCall("*", "/api/v0/acl-logs", …)` is false), `aUiConditionThatAsksForARoleIsSwitched`.
- [ ] **Step 2:** Run `./gradlew --no-daemon :modules:authorization:test --tests '*AccessChangeUnitTest'` — expected: FAIL.
- [ ] **Step 3:** Branch on the Statement scope wherever `method`/`path` are compared, using pattern `includes`/`overlaps` for `UI`; `RoleCondition` compiles `UI` with the UI schema.
- [ ] **Step 4:** Run the same command — expected: PASS.
- [ ] **Step 5:** Commit `feat(authorization): require delegation to give UI access`.

### Task 3: Declarations, manifest and server catalog

**Files:**

- Create: `client/scripts/ui-resources.mjs`, `client/scripts/ui-resources.unit.test.ts`, `client/hosts/web/ui-resources-retired.json`, `.../ui-access/{define.ts,ui-resources.generated.ts}`, `server/apps/web/src/main/resources/ui/ui-resources.json`, `.../authorization/ui/{UiContext,UiResource,UiResourceFamily}.java`, `.../authorization/ui/application/api/UiResourceCatalog.java`, `server/apps/web/.../api/v0/auth/ui/ManifestUiResourceCatalog.java`
- Modify: `client/package.json`, `client/hosts/web/package.json`, `client/hosts/web/src/app/_layouts/workspace/navigation.ts`, `.github/workflows/client.yaml`, `RuntimeStatementPolicyValidator.java`

**Interfaces — Produces:**

```ts
export function defineUIResource<const Id extends string>(d: { id: Id; label: string; context: "instance" | "organization"; replaces?: string[] }): typeof d;
export function defineUIResourceFamily<const Id extends string>(d: { id: Id; label: string; context: "organization"; replaces?: string[] }): typeof d;
// ui-resources.generated.ts
export type UIResourceId = /* union */; export type UIResourceFamilyId = /* union */;
export const UI_MANIFEST_VERSION: string;
```

```java
public record UiResource(String id, String label, UiContext context, List<String> replaces) {}

public record UiResourceFamily(String id, String label, UiContext context, List<String> replaces) {}

public interface UiResourceCatalog {
  String version();
  /** Fixed resources of the scope's context, plus one resource per family member in that scope. */
  List<UiResource> resources(AccessScope accessScope);
  List<UiResourceFamily> families();
  boolean matchesAny(UiResourcePattern pattern, Applicability applicability);
}
```

Manifest: `{"version": "<sha256 of resources and families>", "resources": [...], "families": [...]}`, sorted by `id`.

Page IDs, declared here and reused by navigation (context of its list in `navigation.ts`): `people.page`, `groups.page`, `roles.page`, `access-rules.page`, `acl-log.page`, `organizations.page`, `configuration.page`, `audit-history.page`, `tickets.page`, `ticket-types.page`, `ticket-fields.page`, `organization-people.page`, `organization-groups.page`, `organization-roles.page`, `organization-rules.page`. Also `statement-playground.page`, `configuration.comment-retention`, `people.detail.effective-statements`.

- [ ] **Step 1: Write the failing tests** for `collect(files, retired, baseRetired)`: it returns both `<UIResource id label context>` and definition calls; an identical repeat is one entry; it throws with the file and line for a non-literal `id`, `Tickets.page`, a single segment, two labels for one ID, a retired ID in use, and a retired list that lost an ID. Server: `ManifestUiResourceCatalogUnitTest` — members are `<family>.<key>` for every registered Field including archived ones, only in that Organization; `validateUi` refuses `tickets.nothing` and accepts `tickets.*`.
- [ ] **Step 2:** Run `pnpm --dir client exec vitest run --project unit scripts/ui-resources` — expected: FAIL.
- [ ] **Step 3: Implement.** `node client/scripts/ui-resources.mjs` writes both outputs; `--check [--base <ref>]` fails on drift and, with `--base`, on an ID that disappeared without being retired. The web `build` script checks the generated TypeScript (the Docker context has no `server/`); the client workflow runs the full `--check --base`, and also runs when the manifest or retired list changes. Pin `oxc-parser` `0.159.0` as a client dev dependency.
- [ ] **Step 4:** Run `pnpm --dir client ui-resources:check && pnpm --dir client typecheck && (cd server && ./gradlew --no-daemon :apps:web:test)` — expected: PASS.
- [ ] **Step 5:** Commit `feat(authorization): collect declared UI resources into a manifest`.

### Task 4: Decision and resource APIs

**Files:**

- Create: `.../authorization/ui/application/api/UiAccess.java`, `.../ui/application/service/UiAccessService.java`, `server/apps/web/.../api/v0/auth/ui/UiResourceController.java`
- Modify: `request/configuration/RequestAuthorizationConfiguration.java`, `web/api/support/SelfServiceRoutes.java`, `server/apps/web/src/main/resources/static/api/docs/openapi.yaml`
- Test: `UiAccessServiceUnitTest.java`, `UiAccessIntegrationTest.java`

**Interfaces — Produces:**

```java
public interface UiAccess {
  /** IDs, family members included, that the principal may see in the access scope. */
  List<String> allowed(AuthorizationPrincipal principal, AccessScope accessScope);
}
```

`GET /api/v0/ui-access?organizationId=` → `{manifestVersion, allowed: string[]}` (operationId `getUiAccess`, self-service). `GET /api/v0/ui-resources?organizationId=` → `{manifestVersion, resources: [{id,label,context}], families: [{id,label,context}]}` (operationId `listUiResources`, ordinary authorization).

- [ ] **Step 1: Write the failing tests:** no Statement → empty; Allow `*` → all of the context; Deny wins; a condition that errors denies only its resources; Deny `…custom-fields.Salary` keeps `…custom-fields.salary`; Deny on a `replaces` ID hides the new ID, Allow on it gives nothing. Integration: two Users differ on the same Organization; an Allow of another Organization gives nothing; revoking a Statement changes the next response; `ui-access` answers a User with no Role with an empty list, not 403.
- [ ] **Step 2:** Run `./gradlew --no-daemon :modules:authorization:test :apps:web:test --tests '*UiAccess*'` — expected: FAIL.
- [ ] **Step 3: Implement.** Resolve effective Statements once, compile each `UI` Statement once, decide each resource with `RequestAuthorizationDecider`; only Deny rules also match `replaces`. The controller takes `@SelectedAccessScope(readOnly = true)`. Update the OpenAPI snapshot from the CI artifact ([runbook](../../runbooks/ci/openapi.md)).
- [ ] **Step 4:** Run the same command — expected: PASS.
- [ ] **Step 5:** Commit `feat(authorization): answer which UI resources the caller may see`.

### Task 5: Client contract and primitives

**Files:**

- Create: `client/packages/protocol/src/contracts/ui-access.ts`, `client/packages/kernel/src/modules/ui-access/ui-access.ts`, `.../ui-access/{UIAccessProvider,UIResource,UIPageGuard}.tsx`, `.../ui-access/ui-access.browser.test.tsx`
- Modify: `protocol/src/index.ts`, `kernel/src/kernel.ts`, the SDK registration, `app/_layouts/workspace/WorkspaceShell.tsx`, `messages/{en,vi,ja}.json`

**Interfaces — Produces:**

```ts
sdk.uiAccess.get({ organizationId?: string }) // { manifestVersion: string; allowed: string[] }
sdk.uiAccess.resources({ organizationId?: string })
type UIDecision = "loading" | "allowed" | "denied" | "failed";
function useUIAccess(id: UIResourceId): UIDecision;
function useUIFamilyAccess(family: UIResourceFamilyId): (member: string) => boolean;
<UIResource id label context fallback?>children</UIResource>
<UIPageGuard id>children</UIPageGuard>   // skeleton while loading, shared "no access" view when denied
```

- [ ] **Step 1: Write the failing tests:** allowed renders, denied and loading leave nothing in the DOM; a failed request hides and offers Retry; after switching Organization no element of the previous one is present while the new answer is pending; a 401 reaches the session-expired path; a different `manifestVersion` offers a reload; a new answer after window focus hides a revoked element.
- [ ] **Step 2:** Run `pnpm --dir client exec vitest run --project browser ui-access` — expected: FAIL.
- [ ] **Step 3: Implement.** One query per scope, key `["ui-access", userId, organizationId ?? "instance"]`, `gcTime: 0`, `staleTime: 0`, no placeholder data. Refetch on pathname change and window focus, after every successful mutation and after any 403.
- [ ] **Step 4:** Run the same command, then `pnpm --dir client typecheck && pnpm --dir client lint` — expected: PASS.
- [ ] **Step 5:** Commit `feat(client): render UI resources only when they are allowed`.

### Task 6: Managing UI Statements

**Files:** Modify `protocol/src/contracts/authorization.ts`, `features/authorization/{CreateAccessRule,AccessRuleList}.tsx`, `features/authorization/playground/{DraftSection,InputsSection,InputEditor,ResultSection,StatementDialog}.tsx`, `request/application/service/StatementPlaygroundService.java`, `StatementPlaygroundController.java`; Create `features/authorization/UIResourcePicker.tsx`

**Interfaces — Produces:** statement `target: {api?: {method, path}} | {ui?: {resource}}`; playground draft accepts `{effect, scope: "ui", resource, policy}`; playground input accepts `{user, resource, organizationId?}` in place of `method`/`path`; `decidedIn` gains `"UI"`.

- [ ] **Step 1: Write the failing tests:** server — a UI run reports the current and with-draft decision and the deciding Statements; browser — the add form creates a `ui` rule with a picked resource or pattern, the rule list shows the resource and marks a target that matches nothing, the playground runs a UI input.
- [ ] **Step 2:** Run `./gradlew --no-daemon :apps:web:test --tests '*StatementPlayground*'` and `pnpm --dir client exec vitest run --project browser authorization` — expected: FAIL.
- [ ] **Step 3: Implement.** The picker lists `ui-resources`, filters by ID and label, and accepts a typed pattern.
- [ ] **Step 4:** Run the same commands — expected: PASS.
- [ ] **Step 5:** Commit `feat(authorization): manage and test UI Statements`.

### Task 7: Managed defaults

**Files:** Modify `identity-access/{statements,roles}.yaml`, `ScopeAdministratorTemplate.java`; Test `ManagedUiAccessIntegrationTest.java`

- [ ] **Step 1: Record what Basic User sees today.** In the new test, call each path of the legacy `Workspace` table as a User with only `basic-user` and assert the set that answers 200. That set is the Basic User list.
- [ ] **Step 2: Write the failing tests:** System Operator is allowed every manifest resource; Administrator every one except `acl-log.*`, `statement-playground.*`, `configuration.comment-retention`, `people.detail.effective-statements`; Organization and Project administrators every one of their scope except `acl-log.*`, `statement-playground.*`; Basic User exactly the recorded pages; for Administrator every allowed page resource has a path that answers 200; every seeded UI target matches the manifest.
- [ ] **Step 3:** Run `./gradlew --no-daemon :apps:web:test --tests '*ManagedUiAccess*'` — expected: FAIL.
- [ ] **Step 4: Implement.** UI Allow `*` with the applicability of the Role's API Allow, UI Denies for the exceptions, one Allow per Basic User resource. Every seeded condition is `return true;`.
- [ ] **Step 5:** Run `./gradlew --no-daemon :apps:web:test :apps:migration:test` — expected: PASS.
- [ ] **Step 6:** Commit `feat(authorization): give managed Roles their UI access`.

### Task 8: Pages, navigation and removal of the legacy checks

**Files:**

- Modify: `app/_layouts/workspace/{WorkspaceShell,OrganizationSwitcher,navigation}.ts*`, `overview/WorkspaceOverview.tsx`, `settings/WorkspaceSettings.tsx`, `work/access/people/PeopleWithAccessPageContent.tsx`, every `page.tsx` under `(workspace)`, `features/identity/EffectiveStatements.tsx`, `features/identity/organization-access/PersonAccess.tsx`, `features/configuration/CommentRetention.tsx`
- Delete: `app/_layouts/workspace/WorkspaceAccess.tsx`, `kernel/src/modules/workspace/`, `protocol/src/contracts/workspace.ts`

- [ ] **Step 1: Write the failing tests:** navigation shows exactly the allowed destinations; a direct URL to each denied page shows "no access"; no request is made to probe a destination; a page whose UI is allowed and API answers 403 shows "no access" in place; denied effective Statements and comment retention render nothing and send no request.
- [ ] **Step 2:** Run `pnpm --dir client exec vitest run --project browser` — expected: the new tests FAIL.
- [ ] **Step 3: Implement.** Each destination carries its page resource; a route page is guarded by its destination's ID, and a create or edit page also by `<area>.actions.create` or `<area>.actions.edit`. Keep the password permission probe and comment permission flags, and messages for refused calls.
- [ ] **Step 4:** Run `pnpm --dir client exec vitest run --project browser && pnpm --dir client typecheck && pnpm --dir client lint` — expected: PASS, and `grep -rn "canRead\|WorkspaceAccess" client/{hosts,packages}/*/src` prints nothing.
- [ ] **Step 5:** Commit `feat(client)!: decide pages and navigation by UI Statements`.

### Task 9: Actions, sections and fields outside Tickets

**Files:** Modify components under `features/{identity,authorization,organization,configuration,audit,ticketing/ticket-types,ticketing/ticket-fields}`, `features/shared/list`; Create `docs/architecture/ui-authorization.md`

- [ ] **Step 1:** Write the inventory table (screen, control or section, resource ID) in `docs/architecture/ui-authorization.md`. IDs: `<area>.actions.<verb>`, `<area>.detail.<section>`, `<area>.detail.fields.<name>`. It covers every SDK call that changes data in these folders.
- [ ] **Step 2: Write the failing test** per feature: with only its `*.page` resources allowed, no control that changes data is in the DOM; with one action allowed, exactly that one is. Keyboard shortcuts of a denied action do nothing.
- [ ] **Step 3:** Run `pnpm --dir client exec vitest run --project browser features` — expected: FAIL.
- [ ] **Step 4:** Wrap each inventory row in `<UIResource>` or `useUIAccess`; run `pnpm --dir client ui-resources`.
- [ ] **Step 5:** Run Step 3's command and `pnpm --dir client ui-resources:check` — expected: PASS.
- [ ] **Step 6:** Commit `feat(client): authorize actions and sections of administration screens`.

### Task 10: Tickets, per screen

**Files:** Modify `features/ticketing/tickets/{CreateTicket,TicketDetail,TicketFieldInputs,TicketHistory,Tickets,ticket-search-model}.ts*`, `features/ticketing/discussions/*.tsx`

**Interfaces — Consumes:** `useUIFamilyAccess` with the families `tickets.{create,detail,edit,history,filter,sort}.custom-fields`.

- [ ] **Step 1: Write the failing tests:** denying `salary` on one of the six screens hides it there only; denying `tickets.*.custom-fields.salary` hides it on all six; an edit sends no value for a hidden Field; a required Field hidden on create shows the reason and disables Create; a filter or sort on a hidden Field is dropped from the view; actions and discussion controls follow their resources.
- [ ] **Step 2:** Run `pnpm --dir client exec vitest run --project browser ticket` — expected: FAIL.
- [ ] **Step 3: Implement** and add the rows to the inventory; run `pnpm --dir client ui-resources`.
- [ ] **Step 4:** Run Step 2's command — expected: PASS.
- [ ] **Step 5:** Commit `feat(client): authorize Ticket screens and custom Fields per screen`.

### Task 11: End-to-end proof, documentation and readiness

**Files:** Create `e2e/tests/authorization/ui-access.e2e.spec.ts`; Modify `docs/architecture/ui-authorization.md`, `docs/index.md`, `.changes/fragments/`; Delete `docs/superpowers/`

- [ ] **Step 1:** E2E: two Users see different UI on one page; revocation applies without rebuild or restart; a hidden action called through the API is refused when its API Statement is missing. Follow the `e2e-test-writer` skill.
- [ ] **Step 2:** Run `pnpm --dir e2e typecheck` — expected: PASS. The deployed suite runs in CI.
- [ ] **Step 3:** Move the design decisions into `docs/architecture/ui-authorization.md` (resource identity lifecycle, coverage rules, API, delegation) and delete `docs/superpowers/`.
- [ ] **Step 4:** Replace the changelog fragment: `mise exec -- pnpm run repo changelog new --interactive=false --kind breaking --body "…"`, saying that screens now need UI Statements and that custom Roles must be given them.
- [ ] **Step 5:** Run `qc` (mode `review`) and `sa`, each with only the issue, scope and commits; fix blocking and major findings and repeat on the new head.
- [ ] **Step 6:** Push, update the PR title and description from the template, resolve CI. Report visual compare failures with the candidates artifact and wait for approval.
