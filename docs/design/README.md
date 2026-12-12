---
type: Engineering Standard
title: "UI testing and visual baseline approval"
description: "Real screen capture, comparison and independent visual approval."
tags:
  - ui
  - visual
  - verification
---

# UI testing and visual baseline approval

[DESIGN.md](../../DESIGN.md) defines design tokens and layout rules. Approved lossless WebP images define the visual contract for real, rendered UI. Neither replaces the product specification.

## Testing responsibilities

| Layer              | Tool                                         | Responsibility                                                                |
| ------------------ | -------------------------------------------- | ----------------------------------------------------------------------------- |
| Unit               | Vitest Node                                  | Pure logic, data transformations, and server-side utilities                   |
| Component behavior | Vitest Browser Mode with Playwright provider | Isolated React interactions, focus, keyboard, pointer, and touch behavior     |
| Visual             | Playwright Test                              | Real component and screen rendering, responsive layouts, and theme regression |
| End-to-end         | Playwright Test                              | Real user journeys through deployed application boundaries                    |
| Accessibility      | axe-core                                     | Automated accessibility checks, supplemented by manual review                 |

Use the existing E2E package and Playwright runner for visual tests. Reuse production components in an isolated component gallery once the UI foundation exists. Do not duplicate behavioral tests or use a second screenshot comparison engine. Browser Mode and axe-core dependency installation and verification are pending; the existing Vitest tests remain in place.

For exhaustive CPU-bound unit tests, use independent test files so Vitest can schedule them on separate workers. The HEX-to-OKLCH round-trip suite under `client/test/` partitions the entire 24-bit RGB space into four adjacent half-open ranges; it still exercises the production converter, wire validator and exact reverse conversion for every input. Keep the ranges exhaustive and non-overlapping rather than replacing them with sampling. The root `client/vitest.config.ts` defaults to Node, with per-file jsdom opt-in for existing DOM tests. Compare Vitest's per-file durations and total duration when diagnosing test latency.

Client CI runs the standard suite with the existing per-file coverage gates, excluding only the four named exhaustive color partitions, then runs those four partitions without coverage. Both steps must succeed and use at most two workers. The exhaustive helper imports only UI color code, which is outside the current coverage scope; if its dependencies or the coverage scope change, revalidate coverage equivalence before retaining this isolation. Keep `pnpm test` unchanged for local full-suite coverage. The same-runner trial in [PR #393](https://github.com/taskmigo/taskmigo/pull/393) compared exact test identities and covered source/statement/function/branch maps: all six runs passed the same 205 tests in 22 files and preserved all 13 covered source files at 100%. Median combined command time fell from 19.857 s to 13.729 s, including both split process startups. See [benchmark evidence](https://github.com/taskmigo/taskmigo/actions/runs/48215963492); this is one runner, not a guaranteed duration.

## Visual baseline ownership and approval

- Store canonical screen lossless WebP images under `docs/design/screens/<screen>/<project>.webp` and component lossless WebP images under `docs/design/components/<component>/<project>.webp`. The tracked WebP image is both the visual review reference and Playwright snapshot, not a duplicated illustration.
- Capture every registered screen and meaningful state from the actual application or actual component gallery. Never use an HTML mockup, generated illustration, edited screenshot, or manually drawn frame as a golden image.
- Use Playwright's native lossless WebP screenshot assertion to capture stable images and its native buffer snapshot assertion to compare the captured images, with explicit `.webp` names, `threshold: 0` and `maxDiffPixels: 0`. Never use lossy encoding or a second screenshot comparator. Generate candidates in the pinned browser environment and compare those exact bytes with the approved baseline using the pinned Playwright version; commit exact candidate bytes. A format-only migration may re-encode existing tracked images if every decoded RGBA byte and dimension is unchanged, the original Git blob hashes are verified, and the exact migration revision is reviewed. Only a human-reviewed merge makes candidates approved baselines.
- Any added, replaced, renamed, or deleted baseline, capture case, viewport, screenshot tolerance, mask, browser version, or approval rule requires independent human approval of the exact changed revision. Architecture approval is not approval of a WebP image.
- Review baseline, candidate and Playwright diff in the PR. For new screens review the candidate; for removed screens explain the reason. Review lossless WebP images at their native size. If dimensions or redlines are needed, keep annotations separate from canonical lossless WebP images.
- Never approve on behalf of the maintainer, automatically update golden files in a verification job, loosen tolerances to hide a difference, or bypass a failed visual test. A new commit invalidates approval.

## Capture and verification

The UI Visual workflow also runs when the committed OpenAPI snapshot changes, even without client or fixture edits. The snapshot is an input to both the generated mock handlers and TypeScript contracts, so contract-only changes must revalidate the production UI against its approved baselines.

The separate [visual Playwright configuration](../../e2e/playwright.visual.config.ts) starts the normal production Next.js build on loopback and [test-only MSW and OIDC servers](../../e2e/visual/backend/README.md). It executes the real Web routes, session handling and OAuth client. The OIDC fixture uses `oidc-provider` for the protocol and serves the exact Authorization Vite build with server-owned context. MSW Source generates business API handlers from the existing OpenAPI snapshot, and MSW Serve exposes them on loopback. No separate preview application, alternate UI route, session injection, or production preview flag is permitted. Mock responses contain synthetic data only; unknown backend requests fail explicitly. Generate TypeScript contracts from the same snapshot at typecheck time. Use explicit deterministic typed scenario overrides for any business data appearing in screenshots; automatically seeded responses are for contract exploration, not approved visual fixtures. Each added screen or component must register meaningful states before it can be considered complete.

The initial projects are desktop (1440 × 900), large desktop (1920 × 1080), tablet landscape (1194 × 834), tablet portrait (834 × 1194), and mobile (390 × 844). Current placeholder pages have no implemented theme toggle; add light and dark coverage when the actual theme exists. Add loading, empty, error, validation and dialog cases where applicable. Use stable seeded data, locale, clock, fonts, viewport, CSS-pixel scale, and disabled animations; never mask meaningful dynamic content just to pass.

UI Visual builds both production browser applications and generates candidate lossless WebP images in a separate output directory using the pinned Playwright container. After a successful fresh capture, the required browserless comparison verifies the exact captured images using `toMatchSnapshot` and `--update-snapshots=none` without launching a second browser. The workflow checks that canonical baseline paths remain unchanged. The format and inventory check rejects lossy, non-WebP, animated or unregistered baseline files and missing candidates/baselines. Visual comparison fails for a missing or mismatched baseline; a first capture is therefore intentionally not a passing comparison. Chromium visual runs disable partial rasterization to reduce history-dependent edge rendering after client navigation and filter updates. If approved-baseline comparison fails after successful capture, a separate native Playwright verification compares against that run's captured candidates without updating them. Its diagnostics are stored in the artifact's reproducibility directory, separate from the baseline review report. A passing diagnostic demonstrates same-run reproducibility only; it never overrides the approved-baseline failure. Changes to rendering options and any resulting baseline changes require review. Kubernetes Integration runs only real end-to-end tests. Open **UI Visual → Summary** for failed screenshot comparisons (Before, After, Diff), or download the visual-review artifact from the exact head. Inspect the candidate and compare output, and commit reviewed candidate files at their canonical paths. Do not commit test-result or diff directories. The candidate directory mirrors `docs/design/screens/` and `docs/design/components/`; Playwright-generated diff/report attachments are diagnostic, not canonical baselines. The capture command removes its stale candidate directory before every run. Run `visual:verify` for an independent browser-based comparison when investigating parity, and `visual:reproduce` to check reproduction against the captured candidates.

From the repository root, using the pinned client toolchain and matching browser image:

```sh
pnpm --dir client install --frozen-lockfile
pnpm --dir client preview:build
pnpm --dir e2e install --frozen-lockfile
pnpm --dir e2e run visual:capture
pnpm --dir e2e run visual:compare
pnpm --dir e2e run visual:check
```

Use the same pinned CI environment to produce canonical lossless WebP images; local captures in a different environment are exploratory only. For the initial PNG-to-WebP migration, all 25 original tracked CI PNGs were re-encoded without changing decoded RGBA bytes or dimensions (504,130 to 150,168 bytes, 70.21% smaller). Native Playwright comparison still verifies the migrated images against newly rendered screenshots. The first candidate run must be reviewed before any WebP image is accepted.

## Visual CI performance investigation

See [visual experiments and rejected alternatives](../evidence/visual-performance.md) for profiling, fixture isolation and browser environment comparisons.

## GitHub merge gate

GitHub's native review enforcement is required in addition to screenshot comparison. Configure the target branch ruleset or protection to require a pull request, at least one independent human review, required code-owner review, stale review dismissal, and approval of the most recent reviewable push. Require both UI Visual / Capture and compare and Kubernetes Integration / Deploy and test on the current head for visual changes. During iterative design review, label the PR `project:client` and keep it in Draft: integration stops before installation or deployment only when every changed path (including rename sources) is in the presentation-only allowlist. Changes to Spring Authorization Server, API routes, authentication modules, deployment, integration tests or unknown paths always run full integration even in a draft. A failed or incomplete changed-file lookup cannot defer integration. Deferral deliberately leaves the check non-passing. After reviewing lossless WebP images and accepting the design, mark the PR Ready for review; that event and subsequent pushes run real E2E. Draft status is not approval evidence, and deferral is never a pass. Restrict bypass actors and direct pushes. Protect CODEOWNERS, the workflow, capture configuration and visual cases themselves. CODEOWNERS in the target branch governs reviews; a rule introduced by a PR does not retroactively protect that PR.

The designated repository admin is `@fengzjin`. A PR authored by that same account (including delegated AI actions) cannot be independently approved by it; configure an additional independent human code owner or use a distinct author identity. Never grant an automation account approval or bypass rights. A connector-written review or comment is not evidence of human approval.

The current ruleset only prevents deletion and non-fast-forward updates; branch-protection read access is unavailable to the connector. Do not claim technical enforcement until an administrator configures and verifies the required rules, including a rejected stale approval and a rejected unapproved baseline change.

## Shared UI component boundary

The existing pnpm workspace contains private [`@taskmigo/shadcn`](../../client/packages/shadcn/README.md) and [`@taskmigo/ui`](../../client/packages/ui/README.md) packages. Keep upstream primitive source exact and verify pinned Git blob hashes in Client CI. Applications import only the public `@taskmigo/ui` API; re-export upstream defaults, compose Taskmigo-specific patterns in the public package, and customize semantic theme variables instead of modifying primitives. Upstream upgrades require a reviewed provenance change.

Both production applications execute React and consume the public UI API. Vite owns the authorization application's HTML, asset hashing and Tailwind compilation; Gradle packages the completed artifact without invoking Node. React owns the native credential form, and Spring supplies the CSRF token and failure state through the HTML context. Spring Security owns authentication and sessions. The earlier static-rendering proof of concept was removed; browser behavior is verified on the actual authorization screen against the isolated mock backend and on the deployed server. JavaScript is required. No separate production credential implementation exists.

## Inline review reports

The read-only visual job captures evidence and compares the captured bytes with approved baselines using the same native pixel comparator. A separate publication job, limited to public-repository pushes and same-repository pull requests, publishes a generated Markdown dashboard, per-screen review pages, and changed, new or unverified image evidence to an orphan `visual-review/<run-id>-<attempt>` branch. It never executes artifact contents, modifies canonical baselines, or grants repository write access to the test job. The Summary uses immutable commit URLs, identifies the tested revision and links the original artifact. The Summary contains only a searchable route/state matrix with five viewport columns and separate light/dark links; each link opens the immutable review page and variant anchor. The overview and per-screen pages are published even when capture fails. The inventory combines planned screen keys, canonical baseline paths and captured candidates, distinguishing Changed, New, Unchanged, Missing, Not captured and Unverified. Keep the planned screen inventory aligned with new screenshot cases. Only classify a matching baseline as unchanged when comparison evidence is complete; incomplete runs remain unverified. Component-only snapshots use their component names. Unchanged screenshots remain in the original artifact. The exact capture candidate is linked separately from the native comparison attachment, even when they originate from the same capture. Changing report labels does not rename baseline files. The images contain synthetic preview data only. Fork and private-repository runs retain downloadable artifacts without public image publication. A scheduled cleanup removes review branches older than seven days; deleting a Git ref is not a guarantee of immediate Git object or cache erasure. Reports are evidence, not approval. Both existing login theme comparisons are attempted even when the first screenshot assertion fails.

Playwright comparison diffs may contain PNG bytes even with a `.webp` filename. The Summary publisher preserves diagnostic bytes and uses the actual image format for its published extension; canonical and candidate screenshots remain strictly lossless WebP. Publication failures leave the comparison result unchanged and provide a direct artifact link. The read-only job uses Sharp (pinned to the same version as the Web app dependency) to group Playwright's red diff markers into bounded red-outline regions on a diagnostic copy of After. Yellow anti-aliasing markers are ignored. Each review page shows After with red outlines first, with Before and Diff in collapsed details. The After preview links to the unmodified comparison image, and the separate capture candidate link identifies the exact baseline-eligible bytes. No zoom crops are generated or published. The report shows the exact Playwright-reported changed pixel count rather than the rounded ratio. Missing or dimension-mismatched images retain the available original evidence. Diagnostic PNGs never become canonical baselines; no second comparator or tolerance change is introduced.

Workspace V4 and the Home design are approved design directions, not baseline approvals. The signed-in shell uses real BFF-backed routes; new screenshots must pass independent review before accepting them. Settings and Team are separate domains, and unavailable resources must not appear as working navigation destinations.

## Browser routes

Use domain-oriented, explicit page routes. The authenticated route group is a layout boundary, not a URL prefix. The public Home is `/`; the signed-in landing page is `/overview`. The Ticket domain uses `/work/tickets`, `/work/tickets/new`, `/work/tickets/[ticketId]`, `/work/ticket-types`, `/work/ticket-types/[ticketTypeId]`, and `/work/ticket-fields`. Team is `/team/people` and `/team/groups`. Access is `/access/roles` and `/access/rules`. System is `/system/configuration` and `/system/audit-logs/users`. `/settings` is a navigation hub and `/account` remains a personal account page. Domain prefixes are namespaces, not additional landing pages.

Keep navigation paths in the Web app route module. Preserve the original authenticated page path and query through sign-in, using the existing same-origin OAuth return-target validation. Backend authorization and `/api/auth/*` and `/api/bff/*` remain unchanged. Do not add compatibility routes before the first release.

Workspace form geometry is checked in both themes across all five viewports. The Tickets filter grid must align control heights, maintain 8px horizontal and vertical gaps, and avoid page overflow. The Create ticket form has its own real browser captures and checks equal field widths, native required selection, and standard action sizing. New screen baselines require approval before the inventory gate can pass.

Ticket terminology is canonical across the application and its domain contracts. The historical screenshot keys `work-items` and `create-work-item` are retained only to compare the already approved Before images; report headings use the new browser URLs. Rename those baseline paths only as part of an independently reviewed baseline update.

The Markdown description component captures a rich CommonMark/GFM fixture saved through the real Ticket edit flow in both themes across all five viewports. The Markdown editor component captures the currently supported editable subset. The review page reports bounded computed CSS differences between the actual visual editor and read-only renderer of the same editable fixture; heading typography and paragraph line height must agree. The measurements are diagnostic, not a historical screenshot baseline or an approval. All component candidates follow the normal visual review policy.

The Markdown slash-menu screen captures the searchable contextual command picker on Create Ticket in light and dark themes at every supported viewport. Existing editor captures verify that the permanently visible formatting toolbar is absent.
