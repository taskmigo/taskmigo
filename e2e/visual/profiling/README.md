# Client render profiling

This opt-in experiment runs the real Next.js client with the synthetic HTTP and OIDC fixtures. It is separate from the visual capture resource profiler, screenshot baselines and required CI. No instrumentation is shipped in the production application.

## Run locally

From the repository root, install the pinned mise toolchain and prepare the workspaces:

```sh
pnpm --dir client install --frozen-lockfile
pnpm --dir e2e install --frozen-lockfile
pnpm --dir e2e run typecheck
pnpm --dir client run build:authorization
pnpm --dir e2e exec playwright install chromium
```

Use a single revision identity for the current harness and client:

```sh
export RENDER_PROFILE_REVISION=$(git rev-parse HEAD)
export RENDER_PROFILE_HARNESS=$RENDER_PROFILE_REVISION
pnpm --dir e2e exec playwright test --config=playwright.render-profile.config.ts
```

The default `diagnostic` mode records native React component-track measures and a Chrome trace. `dev-control` keeps the development renderer but disables the custom observer and trace collection. To collect commit fiber summaries and change descriptions, prepare the isolated frozen React Scan Lite workspace and test-only bundles:

```sh
pnpm --dir e2e/visual/profiling/scan-deps install --frozen-lockfile --ignore-scripts
pnpm --dir client exec vite build --config ../e2e/visual/profiling/scan.vite.config.mjs
pnpm --dir client exec vite build --config ../e2e/visual/profiling/scan.vite.config.mjs --mode scan-control
RENDER_PROFILE_MODE=scan pnpm --dir e2e exec playwright test --config=playwright.render-profile.config.ts
```

For an uninstrumented production benchmark, build the client normally:

```sh
pnpm --dir client run build
RENDER_PROFILE_MODE=benchmark pnpm --dir e2e exec playwright test --config=playwright.render-profile.config.ts --repeat-each=4
```

## Render viewer

In `scan` mode each report directory also contains `render-viewer.html`: a self-contained page with a filterable table of renders per component (render reasons, parent-only counts, inclusive ms) and a per-commit component tree. Parent-only entries are investigation candidates, not proof of waste. The GitHub Summary lists the most rendered components per action and points to this file in the artifact.

## System-wide profile

`sdk/render-profile.ts` is an automatic Playwright fixture in the shared `#/sdk` test, used by the visual screens and the deployed E2E tests. It does nothing unless opted in.

- `RENDER_PROFILE_SCAN_BUNDLE` (set by `playwright.render-profile.system.config.ts`) installs React Scan on the synthetic development client and forwards commits across navigations. Build the bundle as in the scan steps above, then run `pnpm --dir e2e exec playwright test --config=playwright.render-profile.system.config.ts` and `node visual/profiling/system-report.mjs visual-results/render-profile/system`. This reuses every visual screen; screenshot assertions are ignored because development rendering is not the approved baseline.
- `RENDER_PROFILE_TIMING=1` records only document timing and long tasks for the last document of each page. Deployed E2E uses production builds and an origin the scan hook ignores, so it has no render reasons.

The report lists application components with the most parent-only renders across the system and per-test activity. Host elements and framework internals without a source location are excluded. Render counts come from a development build and are not production render counts.

## Workflow and evidence

The separate Client render profile PoC workflow runs on same-repository profiling harness changes or by manual dispatch when available. Manual dispatch accepts an optional ancestor base commit SHA; otherwise it compares the dispatched revision with itself. The workflow runs create, list/filter/sort/navigation and edit scenarios four times per mode on one pinned Chromium runner. It restores the exact base client while preserving the head harness and synthetic fixtures.

The `client-render-profile` artifact contains `head/<mode>/` and `base/benchmark/` JSON/HTML reports, native Chrome traces, synthetic control evidence, `comparison.json`, `overhead.json`, and `comparison.md`. Locally, reports are under `e2e/visual-results/render-profile/`. The comparator excludes repetition zero, retains raw samples, calculates medians and rejects failed, missing or incompatible sample sets. Both revisions must support the same scenario contract. Comparison is exploratory, not a required latency gate.

Read the workflow Summary or the single bot-owned PR comment for an evidence verdict, prioritized investigation candidates, the largest observed production timing differences, and expandable detailed tables. Failed or missing evidence replaces previous results. Only the separate same-repository PR publishing job can write comments; the browser job stays read-only. Manual dispatch writes the Summary only. Raw evidence remains in the artifact.

React Scan 0.5.7 and its transitive dependencies are frozen in the isolated `scan-deps` workspace; normal client and E2E installs do not include them. Only the synthetic loopback browser receives the test init script before React loads. The control bundle is not minified so assertions retain component names. Tests distinguish changed props, parent-only observations and a memoized fiber with zero duration.

## Interpretation

- Native component-track labels and Scan fiber observations are not exact render counts. Inclusive durations can include descendant work and overlap; do not sum them across the tree.
- Parent-only candidates have no recorded prop, hook, state or context change and a parent update. They are investigation signals, not confirmed unnecessary renders. Raw events retain fiber identity and creation-site information where available; names can collide and hook comparisons are approximate.
- The report exposes renderer and profiling-hook availability. Next's canary renderer may not expose profiling hooks even though commit summaries work. Missing evidence, event overflow or the 5,000-fiber cap invalidate capture.
- Action timings include Playwright automation, assertion and settling, not INP. Ordered samples on a shared runner can be affected by warm caches and scheduling. Development comparisons estimate incremental capture overhead, not the cost of React development mode.
- Optimize only with matched evidence and review. This experiment does not add a required Change Impact job or modify product behavior. See #463.
